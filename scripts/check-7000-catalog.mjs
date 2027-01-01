import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { SONGS } from '../src/songs-ui.js'
import { SONGS as BASE } from '../src/songs.js'
import { CATALOG_ALL_SONGS } from '../src/songs-catalog-all.js'
import { KARAOKE_EXPANSION_SONGS } from '../src/songs-karaoke-expansion.js'
import { VERIFIED_RANGE_ALL } from '../src/songs-verified-all.js'
import { VERIFIED_RANGE_BATCH_34 } from '../src/songs-verified-batch-34.js'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
const key=s=>s.artist+'\u0000'+s.title
import {expandedCatalog} from '../src/expanded-tracks.js'
const target=7000+expandedCatalog.length
const exact=new Set(SONGS.map(key))
const expected=new Set([...BASE,...CATALOG_ALL_SONGS].map(key))
if(SONGS.length!==target||exact.size!==target||expected.size!==target)throw Error('Expanded catalog missing: '+SONGS.length+' UI / '+exact.size+' unique / '+expected.size+' source')
if(KARAOKE_EXPANSION_SONGS.length<4900)throw Error('Insufficient sourced additions: '+KARAOKE_EXPANSION_SONGS.length)
if(VERIFIED_RANGE_ALL.length!==2500+VERIFIED_RANGE_BATCH_34.length)throw Error('Existing verified vocal ranges were altered')
for(const song of KARAOKE_EXPANSION_SONGS){
 if(song.rangeVerified!==false||song.catalogOnly!==true||!song.artist||!song.title||
    !/^https:\/\//.test(song.sourceUrl)||!song.sourceRecordId||
    song.lowLabel!=null||song.highLabel!=null||song.minMidi!=null||song.maxMidi!=null)
    throw Error('Unsafe karaoke metadata; never invent pitches: '+key(song))
}
const jsdir=path.join(root,'dist','assets')
const assets=fs.readdirSync(jsdir).filter(s=>s.endsWith('.js'))
const bundle=assets.map(x=>fs.readFileSync(path.join(jsdir,x),'utf8')).join('\n')
for(const s of [KARAOKE_EXPANSION_SONGS[0],KARAOKE_EXPANSION_SONGS[Math.floor(KARAOKE_EXPANSION_SONGS.length/2)],KARAOKE_EXPANSION_SONGS.at(-1)]){
 if(!bundle.includes(s.title))throw Error('Sourced song absent from production JS: '+s.artist+' / '+s.title)
}
console.log('Expanded search catalog verified: '+SONGS.length+' unique, '+VERIFIED_RANGE_ALL.length+' sourced vocal ranges, '+KARAOKE_EXPANSION_SONGS.length+' new metadata-only entries')
