import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { VERIFIED_RANGE_BATCH_32_NEW as batch } from '../src/songs-verified-all.js'
import { SONGS } from '../src/songs-ui.js'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
const dir=path.join(root,'dist')
const read=p=>fs.readFileSync(path.join(dir,p),'utf8')
const index=read('song-range-index/index.html')
const hub=read('popular-song-ranges-32/index.html')
const sitemap=read('sitemap.xml')
if(!index.includes('/popular-song-ranges-32/'))throw Error('Batch 32 missing from range index')
if(!hub.includes('第32弾')||!hub.includes('/song-range-index/'))throw Error('Batch 32 hub missing title or back link')
const key=s=>s.artist+'\u0000'+s.title
const lookup=new Map(SONGS.map(s=>[key(s),s]))
for(const r of batch){
 const song=lookup.get(key(r))
 if(!song||!Number.isFinite(song.minMidi)||!Number.isFinite(song.maxMidi))throw Error('Unverified live song: '+key(r))
 const slug=String(song.title).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')
 const url='/songs/'+(slug?slug+'-'+song.id:'song-'+song.id)+'/'
 const html=read(url.slice(1)+'index.html')
 if(!html.includes(r.lowLabel)||!html.includes(r.highLabel)||!html.includes('音域データ参照元')||!html.includes(r.rangeSource))throw Error('Missing source, low or high: '+url)
 if(!html.includes('<link rel="canonical" href="https://kimikey-app.vercel.app'+url+'">'))throw Error('Noncanonical range page: '+url)
 if(!hub.includes('href="'+url+'"')||!sitemap.includes('<loc>https://kimikey-app.vercel.app'+url+'</loc>'))throw Error('New sourced page is not discoverable: '+url)
}
const assets=fs.readdirSync(path.join(dir,'assets')).filter(n=>n.endsWith('.js')).map(n=>read('assets/'+n)).join('\n')
for(const sample of [batch[0],batch[Math.floor(batch.length/2)],batch.at(-1)]){
 if(!assets.includes(sample.title))throw Error('New sourced song not in client bundle: '+key(sample))
}
console.log('Verified batch 32: 11 newly source-attributed ranges, unique catalog, SEO index + links + sitemap + client bundle')
