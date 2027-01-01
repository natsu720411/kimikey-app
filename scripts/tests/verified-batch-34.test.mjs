import {expandedCatalog} from '../../src/expanded-tracks.js'
import {reviewedMatch} from '../../src/reviewed-dec.js'
import {allowedProvider} from '../../src/range-registers.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {SONGS} from '../../src/songs-ui.js'
import {VERIFIED_RANGE_ALL} from '../../src/songs-verified-all.js'
import {VERIFIED_RANGE_BATCH_34 as added} from '../../src/songs-verified-batch-34.js'
const key=s=>s.artist+'\u0000'+s.title
const noteBases={low:33,mid1:45,mid2:57,hi:69,hihi:81}
const offsets={A:0,'A#':1,B:2,C:3,'C#':4,D:5,'D#':6,E:7,F:8,'F#':9,G:10,'G#':11}
const midi=s=>{const m=String(s).match(/^(low|mid1|mid2|hi|hihi)([A-G]#?)$/);return m?noteBases[m[1]]+offsets[m[2]]:NaN}
test('new sourced ranges are exact song matches, without duplicate or invented pitches',()=>{
 assert.equal(SONGS.length,7000+expandedCatalog.length)
 assert.equal(new Set(SONGS.map(key)).size,7000+expandedCatalog.length)
 assert.ok(added.length>0 && added.length<=SONGS.length-2500)
 assert.equal(VERIFIED_RANGE_ALL.length,2500+added.length)
 assert.equal(new Set(VERIFIED_RANGE_ALL.map(key)).size,VERIFIED_RANGE_ALL.length)
 const baseline=new Set(VERIFIED_RANGE_ALL.slice(0,2500).map(key))
 const known=new Map(SONGS.map(s=>[key(s),s]))
 for(const row of added) {
  const id=key(row)
  assert.ok(!baseline.has(id),'preexisting verified range: '+id)
  assert.equal(row.rangeVerified,true)
  if(row.rangeMethod==='licensed-provider-csv')assert.ok(allowedProvider(row));else if(row.rangeMethod==='individual-public-fact-reviewed'&&row.rangeSource==='https://vocal-range.com/archives/post-11939.html'){assert.equal(row.artist,'[Alexandros]');assert.equal(row.title,'12/26以降の年末ソング')}else if(row.rangeMethod==='individual-public-fact-reviewed'&&row.rangeSource==='https://vocal-range.com/archives/post-15863.html'){assert.equal(row.artist,'Ado');assert.equal(row.title,'わたしに花束')}else if(!reviewedMatch(row)) assert.match(row.rangeSource,/^https:\/\/(?:voice-key\.news|kkti\.app|w\.atwiki\.jp|www\.music-key\.com|kimikey-app\.vercel\.app)\//)
  assert.ok(midi(row.lowLabel)<=midi(row.highLabel) && Number.isFinite(midi(row.highLabel)),id)
  const song=known.get(id)
  assert.ok(song,id)
  assert.equal(song.lowLabel,row.lowLabel,id)
  assert.equal(song.highLabel,row.highLabel,id)
  if(row.rangeSource.startsWith('https://kimikey-app.vercel.app/')) { assert.equal(row.rangeMethod,'independent-audio-reviewed'); assert.match(row.rangeSource,/^https:\/\/kimikey-app\.vercel\.app\/audio-range-lab\/evidence\/[a-f0-9]{24}\/$/); assert.ok(row.audioEvidence?.publicSource && row.audioEvidence?.publicRights); assert.match(row.audioEvidence.audioSha256,/^[a-f0-9]{64}$/); }
  assert.equal(song.rangeSource,row.rangeSource,id)
  assert.equal(song.minMidi,midi(row.lowLabel),id)
  assert.equal(song.maxMidi,midi(row.highLabel),id)
 }
})
test('unconfirmed songs are never counted as verified',()=>{
 const verified=SONGS.filter(s=>s.rangeVerified===true&&Number.isFinite(s.minMidi)&&Number.isFinite(s.maxMidi))
 assert.equal(verified.length,2500+added.length)
 assert.equal(SONGS.filter(s=>s.rangeVerified!==true).length,SONGS.length-2500-added.length)
})

test('individually reviewed December 15 additions keep register facts separate',()=>{
 const rows=added.filter(s=>s.rangeMethod==='individual-public-fact-reviewed'&&s.artist==='[Alexandros]');
 assert.equal(rows.length,4);
 const byTitle=new Map(rows.map(s=>[s.title,s]));
 for(const [title,low,high,chest,fal] of [['超える','mid1C','hiD#','hiC#','hiD#'],['12/26以降の年末ソング','mid1D','hiD','hiC','hiD'],['金字塔','mid1F','hiA#','hiA#',undefined],['クラッシュ','mid1C','hiA#','hiA#','hiA#']]){
  const r=byTitle.get(title);assert.ok(r,title);assert.equal(r.lowLabel,low);assert.equal(r.highLabel,high);assert.equal(r.chestLowLabel,low);assert.equal(r.chestHighLabel,chest);assert.equal(r.falsettoHighLabel,fal);
 }
 assert.ok(!byTitle.has('言え'));
});

test('five individually corroborated range facts retain known registers only',()=>{
 const expected=[["SUPER BEAVER","グラデーション","mid1D","hiA","hiA",null],["SUPER BEAVER","決心","mid1C#","hiA","hiA",null],["SUPER BEAVER","ありがとう","mid1F#","mid2G#","mid2G#",null],["SUPER BEAVER","片想い","mid1C","hiA","hiA",null],["Ado","わたしに花束","mid1G","hiD#","hiC","hiD#"]];
 for(const [artist,title,low,high,chest,fal] of expected){const r=added.find(x=>x.artist===artist&&x.title===title);assert.ok(r,title);assert.equal(r.lowLabel,low);assert.equal(r.highLabel,high);assert.equal(r.chestLowLabel,low);assert.equal(r.chestHighLabel,chest);assert.equal(r.falsettoHighLabel??null,fal);assert.equal(r.rangeMethod,'individual-public-fact-reviewed');assert.match(r.rangeCorroboration,/^https:\/\//);}
});
