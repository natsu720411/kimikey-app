import test from 'node:test'
import assert from 'node:assert/strict'
import {keyPlans,octaveComparisons,matchBulkSongs,gachaCandidates,appendJournal,loadJournal,parseKaraokeScoreText} from '../../src/karaoke-smart-tools.js'
import {lookupItunesTrack} from '../../src/itunes-media.js'
const range={limitLowestMidi:48,limitHighestMidi:80,comfortLowestMidi:53,comfortHighestMidi:70}
const song=(artist,title,low=55,high=74,year=2025)=>({artist,title,minMidi:low,maxMidi:high,year,rangeVerified:true})
const x=song('米津玄師','Lemon'),y=song('back number','Lemon'),z=song('Ado','唱',55,90)
test('dual key choices adapt to saved feedback without changing the song data',()=>{
 const plans=keyPlans(x,range,{status:'高かった',keyShift:-2})
 assert.equal(plans.comfort.shift,-3)
 assert.equal(plans.challenge.shift,-2)
 assert.equal(plans.comfort.low,52)
 assert.equal(x.minMidi,55)
 const low=keyPlans(x,range,{status:'低かった',keyShift:-2})
 assert.equal(low.comfort.shift,-1)
 const stable=keyPlans(x,range,{status:'歌えた',keyShift:0})
 assert.equal(stable.comfort.shift,0)
 assert.equal(keyPlans({...x,minMidi:null,maxMidi:null},range),null)
})
test('octave comparisons are actual +/-12 semitones at the selected karaoke key',()=>{
 const parts=octaveComparisons(x,-2)
 assert.deepEqual(parts.map(p=>p.low),[41,53,65])
 assert.deepEqual(parts.map(p=>p.high),[60,72,84])
})
test('bulk song import refuses same-title ambiguity and never invents nonexistent songs',()=>{
 const out=matchBulkSongs('Lemon\n米津玄師 / Lemon\nAdo / 唱\n見つからない曲\n米津玄師 / Lemon',[x,y,z])
 assert.equal(out.found.length,2)
 assert.deepEqual(out.ambiguous,['Lemon'])
 assert.deepEqual(out.missing,['見つからない曲'])
})
test('gacha requires sourced ranges and supports release decades',()=>{
 const items=[x,y,z,{...x,title:'未登録',rangeVerified:false}]
 assert.equal(gachaCandidates(items,range,{decade:2020}).length,3)
 assert.equal(gachaCandidates(items,range,{decade:2010}).length,0)
 assert.equal(gachaCandidates([...items,{...x,title:'発売年不明',year:undefined}],range,{decade:2020}).length,3)
 assert.ok(gachaCandidates(items,range,{fitOnly:true}).every(s=>s.rangeVerified))
})
test('local journal keeps accurate score/date/memo with input validation',()=>{
 const map=new Map()
 const store={getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v)}
 const id='米津玄師\u0000Lemon'
 assert.equal(appendJournal(id,{status:'練習中',keyShift:-2,score:'92.456',date:'2026-12-09',memo:'サビ'},store),true)
 assert.equal(appendJournal(id,{status:'練習中',keyShift:-2,score:'133',date:'2026-12-09'},store),false)
 const saved=loadJournal(store)
 assert.equal(saved.length,1);assert.equal(saved[0].score,92.456);assert.equal(saved[0].memo,'サビ')
})
test('OCR parses explicitly labelled scores only and never guesses',()=>{
 assert.equal(parseKaraokeScoreText('SCORE 97.345 点'),97.345)
 assert.equal(parseKaraokeScoreText('総合得点 88.5 点'),88.5)
 assert.equal(parseKaraokeScoreText('採点 96.758点'),96.758)
 assert.equal(parseKaraokeScoreText('90.00 2026年'),null)
 assert.equal(parseKaraokeScoreText('SCORE 92 SCORE 93'),null)
})
test('Apple media only accepts exact matched artist and song, and links to the store',async()=>{
 const request=async url=>({ok:true,json:async()=>({results:[
  {kind:'song',artistName:'back number',trackName:'Lemon',trackViewUrl:'https://music.apple.com/jp/album/1',artworkUrl100:'https://is1-ssl.mzstatic.com/a.jpg'},
  {kind:'song',artistName:'米津玄師',trackName:'Lemon',trackViewUrl:'https://music.apple.com/jp/album/2',artworkUrl100:'https://is1-ssl.mzstatic.com/a.jpg',previewUrl:'https://audio-ssl.itunes.apple.com/test.m4a'},
 ]})})
 const data=await lookupItunesTrack(x,request)
 assert.equal(data.trackViewUrl,'https://music.apple.com/jp/album/2')
 assert.match(data.previewUrl,/audio-ssl/)
 assert.equal(await lookupItunesTrack(song('unknown','Lemon'),request),null)
})
