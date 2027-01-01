import {expandedCatalog} from '../../src/expanded-tracks.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { VERIFIED_RANGE_BATCH_32 as newest } from '../../src/songs-verified-batch-32.js'
import { VERIFIED_RANGE_ALL, VERIFIED_RANGE_BATCH_32_NEW } from '../../src/songs-verified-all.js'
import { VERIFIED_RANGE_BATCH_34 } from '../../src/songs-verified-batch-34.js'
import { SONGS } from '../../src/songs-ui.js'
const key=s=>s.artist+'\u0000'+s.title
const known=new Map(SONGS.map(s=>[key(s),s]))
const sources=new Set([
 'https://kkti.app/key/articles/christmas-winter-songs',
 'https://kkti.app/key/articles/low-voice-songs',
 'https://kkti.app/key/articles/narrow-range-songs',
 'https://kkti.app/key/articles/woman-low-voice-songs'
])
test('48 individual source-attributed entries and no fabricated ranges',()=>{
 assert.equal(newest.length,48)
 assert.equal(new Set(newest.map(key)).size,48)
 assert.equal(VERIFIED_RANGE_BATCH_32_NEW.length,11)
 assert.equal(VERIFIED_RANGE_ALL.length,2500+VERIFIED_RANGE_BATCH_34.length)
 assert.equal(new Set(VERIFIED_RANGE_ALL.map(key)).size,2500+VERIFIED_RANGE_BATCH_34.length)
 for(const r of newest){
  if(r.artist==='MISIA'&&r.title==='眠れぬ夜は君のせい'){
   assert.equal(r.rangeSource,'https://w.atwiki.jp/saikouon_dokoda/pages/280.html')
   assert.deepEqual([r.lowLabel,r.chestHighLabel,r.falsettoHighLabel,r.highLabel],['mid1G#','hiB','hiE','hiE'])
  }else assert.ok(sources.has(r.rangeSource),'source missing: '+key(r))
  assert.match(r.lowLabel,/^(low|mid1|mid2|hi|hihi)[A-G]#?$/)
  assert.match(r.highLabel,/^(low|mid1|mid2|hi|hihi)[A-G]#?$/)
  assert.equal(r.rangeVerified,true)
  const found=known.get(key(r))
  assert.ok(found,'missing named artist/song: '+key(r))
  assert.equal(found.rangeVerified,true,'not registered as sourced range: '+key(r))
  if(VERIFIED_RANGE_BATCH_32_NEW.some(s=>key(s)===key(r))){
   assert.equal(found.lowLabel,r.lowLabel)
   assert.equal(found.highLabel,r.highLabel)
  }
  assert.ok(Number.isFinite(found.minMidi)&&Number.isFinite(found.maxMidi))
  assert.ok(found.minMidi<=found.maxMidi)
 }
 assert.equal(SONGS.length,7000+expandedCatalog.length)
})
test('known same-title covers never receive another artist’s range',()=>{
 const originals=newest.filter(r=>r.title==='恋')
 assert.equal(originals.length,1)
 assert.equal(originals[0].artist,'back number')
 const covers=SONGS.filter(s=>s.title==='恋'&&s.artist!=='back number')
 for(const cover of covers) assert.notEqual(cover.rangeSource, originals[0].rangeSource)
})
