import { SONGS as UI_SONGS } from '../src/songs-ui.js'
import { VERIFIED_RANGE_ALL } from '../src/songs-verified-all.js'
import { SONGS as BASE_SONGS } from '../src/songs.js'
const key=s=>s.artist+'\0'+s.title
const all=new Map(UI_SONGS.map(s=>[key(s),s]))
const expected=new Set(VERIFIED_RANGE_ALL.map(key))
if(all.size!==UI_SONGS.length)throw Error('Duplicated interactive song identities')
if(all.size<=BASE_SONGS.length)throw Error('Expanded catalog not included in backlog')
let verified=0
for(const id of expected){
  const song=all.get(id)
  if(!song||!Number.isFinite(song.minMidi)||!Number.isFinite(song.maxMidi))throw Error('Sourced range missing from backlog: '+id)
  verified++
}
const missing=UI_SONGS.filter(s=>s.rangeVerified!==true||!/^https:\/\//.test(s.rangeSource||'')||!Number.isFinite(s.minMidi)||!Number.isFinite(s.maxMidi))
if(missing.length!==UI_SONGS.length-verified)throw Error('Backlog must include every unsourced catalog song')
console.log('Catalog backlog check passed: '+UI_SONGS.length+' unique, '+verified+' sourced, '+missing.length+' without range')
