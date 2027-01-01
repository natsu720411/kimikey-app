import {expandedCatalog} from '../../src/expanded-tracks.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { SONGS } from '../../src/songs-ui.js'
import { VERIFIED_RANGE_ALL } from '../../src/songs-verified-all.js'
import { VERIFIED_RANGE_BATCH_33 } from '../../src/songs-verified-batch-33.js'
import { VERIFIED_RANGE_BATCH_34 } from '../../src/songs-verified-batch-34.js'
const key=s=>s.artist+'\u0000'+s.title
const lookups=new Map(SONGS.map(s=>[key(s),s]))
const bands={low:33,mid1:45,mid2:57,hi:69,hihi:81}
const offsets={A:0,'A#':1,B:2,C:3,'C#':4,D:5,'D#':6,E:7,F:8,'F#':9,G:10,'G#':11}
const midi=label=>{const m=label.match(/^(low|mid1|mid2|hi|hihi)([A-G]#?)$/);return m?bands[m[1]]+offsets[m[2]]:NaN}
test('2500 sourced ranges are unique and all 603 additions match existing catalog identities',()=>{
 assert.equal(VERIFIED_RANGE_BATCH_33.length,603)
 assert.equal(VERIFIED_RANGE_ALL.length,2500+VERIFIED_RANGE_BATCH_34.length)
 assert.equal(SONGS.length,7000+expandedCatalog.length)
 assert.equal(new Set(SONGS.map(key)).size,7000+expandedCatalog.length)
 assert.equal(new Set(VERIFIED_RANGE_ALL.map(key)).size,2500+VERIFIED_RANGE_BATCH_34.length)
 const existing=new Set(VERIFIED_RANGE_ALL.slice(0,1897).map(key))
 const added=new Set()
 const sources=new Set()
 for(const row of VERIFIED_RANGE_BATCH_33){
  const id=key(row)
  assert.ok(!existing.has(id),'Already source-verified: '+id)
  assert.ok(!added.has(id),'Duplicate new range: '+id)
  added.add(id)
  assert.equal(row.rangeVerified,true)
  if(row.artist==='sumika'&&row.title==='エンドロール')assert.equal(row.rangeSource,'https://kkti.app/key/songs/751')
  else assert.match(row.rangeSource,/^https:\/\/voice-key\.news\/[A-Za-z0-9-]+-key\/$/)
  sources.add(row.rangeSource)
  const song=lookups.get(id)
  assert.ok(song,'Song does not exist: '+id)
  assert.equal(song.rangeVerified,true)
  assert.equal(song.lowLabel,row.lowLabel)
  assert.equal(song.highLabel,row.highLabel)
  assert.equal(song.rangeSource,row.rangeSource)
  assert.equal(song.minMidi,midi(row.lowLabel))
  assert.equal(song.maxMidi,midi(row.highLabel))
  assert.ok(song.minMidi<=song.maxMidi,'Inverted range: '+id)
 }
 assert.ok(sources.size>=20,'Insufficient independent artist lists: '+sources.size)
 assert.equal(SONGS.filter(s=>s.rangeVerified===true&&Number.isFinite(s.minMidi)&&Number.isFinite(s.maxMidi)).length,2500+VERIFIED_RANGE_BATCH_34.length)
})
test('unverified songs remain unverified and do not receive synthetic notes',()=>{
 const unverified=SONGS.filter(s=>s.rangeVerified!==true)
 assert.equal(unverified.length,SONGS.length-2500-VERIFIED_RANGE_BATCH_34.length)
 const newKeys=new Set(VERIFIED_RANGE_BATCH_33.map(key))
 assert.ok(unverified.every(s=>!newKeys.has(key(s))))
})
