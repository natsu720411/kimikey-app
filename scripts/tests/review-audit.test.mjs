import test from 'node:test'
import assert from 'node:assert/strict'
import {SONGS} from '../../src/songs-ui.js'
import {winterChecks} from '../../src/reviewed-dec.js'
import {noteMidi} from '../../src/range-registers.js'

test('all verified catalog rows retain ordered bounds and a secure reference',()=>{
 const verified=SONGS.filter(s=>s.rangeVerified===true)
 const sources=new Map()
 for(const s of verified){
  const key=s.artist+' / '+s.title
  assert.equal(new URL(s.rangeSource).protocol,'https:',key)
  assert.ok(Number.isFinite(s.minMidi)&&Number.isFinite(s.maxMidi)&&s.minMidi<=s.maxMidi,key)
  for(const label of [s.chestLowLabel,s.chestHighLabel,s.falsettoHighLabel].filter(Boolean)){
   const n=noteMidi(label)
   assert.ok(n!==null&&n>=s.minMidi&&n<=s.maxMidi,key)
  }
  if(!sources.has(s.rangeSource))sources.set(s.rangeSource,new Set())
  sources.get(s.rangeSource).add(s.artist.normalize('NFKC').replace(/\s/g,''))
 }
 console.log('Verified rows',verified.length,'multi-artist source URLs for manual review',[...sources.values()].filter(a=>a.size>1).length)
})
test('reviewed songs use the exact catalog version and only documented registers',()=>{
 assert.equal(winterChecks.length,25)
 for(const r of winterChecks){
  const matches=SONGS.filter(s=>s.artist===r.artist&&s.title===r.title)
  assert.equal(matches.length,1)
  const [s]=matches
  assert.equal(s.rangeVerified,true)
  assert.equal(s.minMidi,noteMidi(r.lowLabel))
  assert.equal(s.maxMidi,noteMidi(r.highLabel))
  assert.equal(s.rangeSource,r.rangeSource)
  assert.equal(s.reviewDate,'2026-12-27')
 }
 const find=t=>winterChecks.find(s=>s.title===t)
 assert.equal(find('舞台に立って').chestLowLabel,undefined)
 assert.equal(find('元彼女のみなさまへ').chestHighLabel,undefined)
 assert.equal(find('あかときリロード').falsettoHighLabel,'hiD')
 assert.equal(find('切望').lowLabel,'lowG#')
})

import {decemberRanges} from '../../src/reviewed-dec.js'
test('December additions preserve song identity and separate chest and falsetto peaks',()=>{
 const bySong=new Map(SONGS.map(s=>[JSON.stringify([s.artist,s.title]),s]))
 assert.equal(decemberRanges.length,147)
 for(const r of decemberRanges){
  const s=bySong.get(JSON.stringify([r.artist,r.title]))
  assert.equal(s.rangeSource,r.rangeSource)
  assert.equal(s.minMidi,noteMidi(r.chestLowLabel))
  assert.equal(s.maxMidi,Math.max(noteMidi(r.chestHighLabel),noteMidi(r.falsettoHighLabel)??0))
  assert.match(r.rangeSource,/^https:\/\/w\.atwiki\.jp\/saikouon_dokoda\/pages\/\d+\.html$/)
 }
})

import {trackAnalyses} from '../../src/reviewed-dec.js'
test('track-level analysis never implies register assignments',()=>{
 assert.ok(trackAnalyses.length>=108)
 for(const r of trackAnalyses){
  assert.match(r.rangeSource,/^https:\/\/keytube\.net\/song\/detail\/\d+$/)
  assert.equal(r.chestHighLabel,undefined)
  assert.equal(r.falsettoHighLabel,undefined)
 }
})
test('rechecked peaks preserve chest and falsetto separately',()=>{
 const find=(artist,title)=>SONGS.find(s=>s.artist===artist&&s.title===title)
 const r=find('RADWIMPS','ふたりごと')
 assert.deepEqual([r.chestHighLabel,r.falsettoHighLabel,r.highLabel],['mid2G','hiD','hiD'])
 assert.equal(find('槇原敬之','遠く遠く').lowLabel,'mid1D#')
 assert.equal(find('GLAY','春を愛する人').highLabel,'hiA#')
})

import {fitsRange,filterScript} from '../shortlist-filter.mjs'
test('shortlist transposes both endpoints, including the exact boundaries',()=>{
 assert.equal(fitsRange(55,70,53,68,-2),true)
 assert.equal(fitsRange(55,70,54,68,-2),false)
 assert.equal(fitsRange(55,70,55,71,2),false)
 assert.equal(fitsRange(55,70,70,55,0),false)
 assert.doesNotThrow(()=>new Function(filterScript.replace(/^<script[^>]*>|<\/script>$/g,'')))
})
test('confirmed corrections reach the interactive catalog',()=>{
 for(const [id,low,high] of [[573,'mid1F#','hiF#'],[606,'mid2B','hiA#'],[749,'mid1G','hiC'],[782,'mid1C','hiA#']]){
  const song=SONGS.find(s=>s.id===id)
  assert.deepEqual([song.lowLabel,song.highLabel],[low,high])
 }
})

import {normalizeQuery} from '../shortlist-filter.mjs'
test('search ignores width, spaces and case',()=>{
 assert.equal(normalizeQuery(' ＬｉＳＡ　 Queen '),'lisaqueen')
 assert.ok(filterScript.includes('normalizeQuery'))
})
test('track analysis bounds reach the catalog',()=>{
 for(const r of trackAnalyses){
  const s=SONGS.find(s=>s.artist===r.artist&&s.title===r.title)
  assert.deepEqual([s.minMidi,s.maxMidi,s.rangeSource],[noteMidi(r.lowLabel),noteMidi(r.highLabel),r.rangeSource],r.title)
 }
})

import {januaryRanges,januaryAnalyses} from '../../src/reviewed-dec.js'
import {filterHtml} from '../shortlist-filter.mjs'
test('January additions resolve to the correct song, source and pitch bounds',()=>{
 const index=new Map(SONGS.map(s=>[JSON.stringify([s.artist,s.title]),s]))
 for(const r of [...januaryRanges,...januaryAnalyses]){
  const s=index.get(JSON.stringify([r.artist,r.title]))
  assert.deepEqual([s.minMidi,s.maxMidi,s.rangeSource],[noteMidi(r.lowLabel),noteMidi(r.highLabel),r.rangeSource],r.title)
  if(r.chestHighLabel)assert.equal(s.maxMidi,Math.max(noteMidi(r.chestHighLabel),noteMidi(r.falsettoHighLabel)??0))
  else assert.match(r.rangeSource,/^https:\/\/keytube\.net\/song\/detail\/\d+$/)
 }
})
test('documented falsetto peaks are retained separately from chest peaks',()=>{
 for(const [artist,title,chest,peak] of [['RADWIMPS','おしゃかしゃま','mid2G#','hiA#'],['サザンオールスターズ','真夏の果実','hiA','hiB'],['サザンオールスターズ','みんなのうた','hiA','hiC'],['松任谷由実','守ってあげたい','hiA','hiC']]){
  const s=SONGS.find(s=>s.artist===artist&&s.title===title)
  assert.deepEqual([s.chestHighLabel,s.falsettoHighLabel,s.highLabel],[chest,peak,peak])
 }
})
test('search handles reversed words, Enter and transposition at both ends',()=>{
 const html=filterHtml([{minMidi:50,maxMidi:70}],String)
 for(const n of [44,76])assert.ok(html.includes('value="'+n+'" selected'))
 const events={}, keyword={value:'',addEventListener:(k,f)=>events[k]=f}
 const form={elements:{keyword,floor:{value:44},ceiling:{value:76},shift:{value:0}},addEventListener:(k,f)=>events[k]=f}
 const links=['LiSA ｜ QUEEN ','別の歌手 ｜ QUEEN '].map(textContent=>({firstChild:{textContent},dataset:{min:50,max:70}}))
 const group={dataset:{label:'A'},querySelectorAll:()=>links.filter(x=>!x.hidden),querySelector:()=>({})}
 const doc={querySelector:k=>k==='#voice-filter'?form:{},querySelectorAll:k=>k.includes('details')?[group]:links}
 new Function('document',filterScript.replace(/^<script[^>]*>|<\/script>$/g,''))(doc)
 keyword.value='queen　ＬｉＳＡ'
 events.input()
 assert.deepEqual(links.map(x=>x.hidden),[false,true])
 assert.equal(group.open,true)
 let stopped=false
 events.submit({preventDefault(){stopped=true}})
 assert.ok(stopped)
 keyword.value=''
 events.input()
 assert.equal(group.open,false)
 assert.ok(links.every(x=>!x.hidden))
})

import {nearestKey} from '../shortlist-filter.mjs'
import {confirmedTracks} from '../../src/track-ranges-20270101.js'
import audit from '../range-audit-20270101.json' with {type:'json'}
test('automatic key is the smallest playable shift, or null when impossible',()=>{
 for(let floor=40;floor<=64;floor++)for(let ceiling=56;ceiling<=80;ceiling++){
  const keys=Array.from({length:13},(_,i)=>i-6).filter(k=>fitsRange(50,68,floor,ceiling,k))
  assert.equal(nearestKey(50,68,floor,ceiling),keys.sort((a,b)=>Math.abs(a)-Math.abs(b))[0]??null)
 }
})
test('track additions and all corrected pitches reach the catalog',()=>{
 assert.equal(confirmedTracks.length,audit.added)
 assert.equal(new Set(confirmedTracks.map(r=>r.rangeSource)).size,confirmedTracks.length)
 const bySource=new Map(SONGS.filter(s=>s.rangeVerified).map(s=>[s.rangeSource,s]))
 for(const {artist,title,rangeSource,lowLabel,highLabel} of confirmedTracks){
  const s=bySource.get(rangeSource)
  assert.deepEqual([s.artist,s.title,s.minMidi,s.maxMidi],[artist,title,noteMidi(lowLabel),noteMidi(highLabel)])
  assert.ok(!s.chestHighLabel&&!s.falsettoHighLabel)
 }
 for(const [artist,title,,,url,low,high] of audit.corrections){
  const s=bySource.get(url)
  assert.deepEqual([s.artist,s.title,s.lowLabel,s.highLabel],[artist,title,low,high])
 }
})

test('song links resolve to a unique release across the entire catalog',()=>{
 assert.equal(new Set(SONGS.map(s=>s.id)).size,SONGS.length)
 for(const [id,title] of [[193,'ライアーダンサー'],[20193,'青い春'],[199,'はなびら'],[20199,'タペストリー'],[211,'元気を出して']]){
  assert.equal(SONGS.find(s=>s.id===id)?.title,title)
 }
})

import {expandedCatalog,addedRanges} from '../../src/expanded-tracks.js'
import review from '../register-audit-20270101.json' with {type:'json'}
test('new releases append to the old catalog and analyses never imply registers',()=>{
 assert.equal(expandedCatalog.length,review.newSongs+newCatalog.length)
 assert.equal(addedRanges.length,review.newSongs+review.newRangesForCatalog)
 const byTitle=new Map(SONGS.map(s=>[s.artist+'\0'+s.title,s]))
 const seen=new Set()
 for(const r of addedRanges){
  const s=byTitle.get(r.artist+'\0'+r.title)
  assert.ok(!seen.has(r.rangeSource))
  seen.add(r.rangeSource)
  assert.deepEqual([s.lowLabel,s.highLabel,s.rangeSource],[r.lowLabel,r.highLabel,r.rangeSource])
  assert.match(s.rangeSource,/^https:\/\/keytube\.net\/song\/detail\/\d+$/)
  assert.ok(!s.chestHighLabel&&!s.falsettoHighLabel&&!s.adLibHighLabel)
 }
})
test('main peaks exclude ad-libs and synthetic voices have no assigned chest register',()=>{
 for(const s of SONGS.filter(s=>s.chestHighLabel)){
  assert.equal(s.maxMidi,Math.max(noteMidi(s.chestHighLabel),noteMidi(s.falsettoHighLabel)??0),s.title)
  if(s.adLibHighLabel)assert.ok(Number.isFinite(noteMidi(s.adLibHighLabel)))
 }
 const find=id=>SONGS.find(s=>s.id===id)
 assert.equal(find(817).highLabel,'hiD')
 assert.equal(find(681).highLabel,'hiD#')
 assert.equal(find(10544).rangeSource,'https://keytube.net/song/detail/178702')
 assert.equal(find(13119).chestHighLabel,undefined)
 assert.equal(find(13120).chestHighLabel,undefined)
 assert.ok(SONGS.some(s=>noteMidi(s.adLibHighLabel)>s.maxMidi))
 assert.ok(review.pendingIds.every(id=>audit.pendingSongIds.includes(id)))
})

import {newCatalog,newAnalyses,newRegisters} from '../../src/verified-expansion.js'
import {suggestedShift,normalizeQuery as normalizeSongQuery} from '../shortlist-filter.mjs'
test('catalog extension preserves ranges and distinct track links',()=>{
 assert.equal(newCatalog.length,review.followUp.newSongs)
 assert.equal(newRegisters.length,review.followUp.existingSongsWithNewRanges)
 const known=new Map(SONGS.map(s=>[s.artist+'\0'+s.title,s]))
 assert.equal(new Set(newAnalyses.map(s=>s.rangeSource)).size,newCatalog.length)
 for(const r of [...newAnalyses,...newRegisters]){
  const s=known.get(r.artist+'\0'+r.title)
  assert.deepEqual([s.lowLabel,s.highLabel,s.rangeSource],[r.lowLabel,r.highLabel,r.rangeSource])
  if(r.rangeMethod==='published-song-analysis')assert.ok(!s.chestHighLabel&&!s.falsettoHighLabel)
 }
 assert.equal(SONGS.filter(s=>s.adLibExampleLabel).length,review.followUp.registerExamples)
 assert.ok(SONGS.every(s=>!s.adLibExampleLabel||(!s.adLibHighLabel&&noteMidi(s.adLibExampleLabel)!=null)))
})
test('chest ceiling applies after transposition without excluding a documented falsetto',()=>{
 assert.equal(suggestedShift(50,74,48,74,69,67,null),-2)
 assert.equal(suggestedShift(50,74,49,74,69,67,null),null)
 assert.equal(suggestedShift(50,74,48,74,69,67,0),null)
 assert.equal(suggestedShift(50,74,48,74,NaN,67,null),null)
 assert.equal(suggestedShift(50,74,48,74,NaN,null,null),0)
 assert.equal(normalizeSongQuery('ｶﾗｵｹ 〜'),normalizeSongQuery('からおけ~'))
})
test('unknown chest notes stay blank and falsetto is retained',()=>{
 const item=id=>SONGS.find(s=>s.id===id)
 assert.deepEqual([item(383).chestHighLabel,item(383).falsettoHighLabel,item(383).highLabel],['hiA#','hiF','hiF'])
 for(const id of [394,396])assert.ok(!item(id).chestHighLabel&&item(id).falsettoHighLabel===item(id).highLabel)
 assert.equal(review.previousPendingIds.length,29)
 assert.deepEqual(review.pendingIds,[])
 assert.match(item(885).rangeVersion,/Yui final ver/)
 assert.deepEqual([item(885).chestHighLabel,item(885).falsettoHighLabel],['hiD','hiD'])
 assert.deepEqual([item(99).lowLabel,item(99).highLabel],['mid1B','hiB'])
})
