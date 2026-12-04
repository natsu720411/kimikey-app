import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {SONGS as base} from '../src/songs.js'
import {CATALOG_ALL_SONGS as catalog} from '../src/songs-catalog-all.js'
import {TRENDING_SONGS_20261205 as latest} from '../src/songs-trending-20261205.js'
import {VERIFIED_RANGE_ALL as verified} from '../src/songs-verified-all.js'
const dir=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','dist')
const read=p=>fs.readFileSync(path.join(dir,p),'utf8')
const page=read('trending-songs-202612/index.html')
const stats=JSON.parse(read('trending-songs-stats.json'))
const all=new Set([...base,...catalog].map(s=>s.artist+'\u0000'+s.title))
if(latest.length!==14||all.size!==stats.searchableSongs||stats.verifiedSongs!==verified.length)throw Error('December chart stats are inconsistent')
if(!fs.readFileSync(path.join(dir,'..','src','main.js'),'utf8').includes('href="/trending-songs-202612/"'))throw Error('Homepage app navigation missing')
for(const pageName of ['songs/index.html','song-range-index/index.html','latest-chart-songs/index.html']){
 if(!read(pageName).includes('href="/trending-songs-202612/"'))throw Error('Missing December discovery link: '+pageName)
}
if(!read('sitemap.xml').includes('<loc>https://kimikey-app.vercel.app/trending-songs-202612/</loc>'))throw Error('December page missing from sitemap')
const js=fs.readdirSync(path.join(dir,'assets')).filter(x=>x.endsWith('.js')).map(x=>read('assets/'+x)).join('\n')
for(const s of latest){
 if(!all.has(s.artist+'\u0000'+s.title)||!(js.includes(s.title)||js.includes(s.title.replaceAll("'","\\'")))||!page.includes(s.title.replaceAll('&','&amp;')))throw Error('December song missing from search/catalog: '+s.artist+'/'+s.title)
}
if(!page.includes('音域未確認')||page.includes('最高音はhi'))throw Error('December page implies unverified vocal ranges')
console.log('December trending check passed: 14 new searchable songs, dated links, no fabricated notes, '+all.size+' total')
