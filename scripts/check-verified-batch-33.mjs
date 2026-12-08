import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { SONGS } from '../src/songs-ui.js'
import { VERIFIED_RANGE_BATCH_33 } from '../src/songs-verified-batch-33.js'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
const dir=path.join(root,'dist')
const read=p=>fs.readFileSync(path.join(dir,p),'utf8')
const sitemap=read('sitemap.xml')
const index=read('song-range-index/index.html')
const map=new Map(SONGS.map(s=>[s.artist+'\u0000'+s.title,s]))
const slug=s=>{
 const ascii=String(s.title).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')
 return ascii?ascii+'-'+s.id:'song-'+s.id
}
if(VERIFIED_RANGE_BATCH_33.length!==603)throw Error('Only '+VERIFIED_RANGE_BATCH_33.length+' of 603 expected sourced additions')
for(let i=0;i<VERIFIED_RANGE_BATCH_33.length;i++){
 const item=VERIFIED_RANGE_BATCH_33[i]
 const s=map.get(item.artist+'\u0000'+item.title)
 if(!s)throw Error('New sourced range missing from app: '+item.artist+' / '+item.title)
 const url='/songs/'+slug(s)+'/'
 const file=url.slice(1)+'index.html'
 if(!fs.existsSync(path.join(dir,file)))throw Error('Missing range detail page: '+file)
 const html=read(file)
 const lowOk=html.includes(item.lowLabel)
 const highOk=html.includes(item.highLabel)
 const citationOk=html.includes(item.rangeSource)
 const canonicalOk=html.includes('https://kimikey-app.vercel.app'+url)
 const noIndex=/<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(html)
 if(!lowOk||!highOk||!citationOk||!canonicalOk||noIndex)
   throw Error('Incomplete new source page: '+file+' low='+lowOk+' high='+highOk+' citation='+citationOk+' canonical='+canonicalOk+' noindex='+noIndex)
 if(!sitemap.includes('<loc>https://kimikey-app.vercel.app'+url+'</loc>'))throw Error('Missing new sitemap URL: '+url)
 const hub='/popular-song-ranges-'+(33+Math.floor(i/100))+'/'
 const h=read(hub.slice(1)+'index.html')
 if(!h.includes('href="'+url+'"'))throw Error('Sourced page missing hub link: '+url)
}
for(let i=33;i<=39;i++){
 const url='/popular-song-ranges-'+i+'/'
 if(!index.includes('href="'+url+'"')||!sitemap.includes('<loc>https://kimikey-app.vercel.app'+url+'</loc>'))
  throw Error('Missing index/sitemap hub '+i)
 const h=read(url.slice(1)+'index.html')
 if(!h.includes('/song-range-index/'))throw Error('Missing hub backlink '+i)
}
const assets=fs.readdirSync(path.join(dir,'assets')).filter(s=>s.endsWith('.js')).map(s=>read('assets/'+s)).join('\n')
for(const item of [VERIFIED_RANGE_BATCH_33[0],VERIFIED_RANGE_BATCH_33[302],VERIFIED_RANGE_BATCH_33[602]]){
 if(!assets.includes(item.title))throw Error('Production bundle missing range: '+item.title)
}
console.log('2500 sourced ranges checked: 603 new detail pages, 7 additional hubs, sitemap, canonical, browser JS')
