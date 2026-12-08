import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { VERIFIED_RANGE_ALL } from '../src/songs-verified-all.js'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','dist')
const read=p=>fs.readFileSync(path.join(root,p),'utf8')
const sitemap=read('sitemap.xml')
const manifest=JSON.parse(read('artist-karaoke-guides/manifest.json'))
const verified=new Set(VERIFIED_RANGE_ALL.map(s=>s.artist+'|'+s.title))
const titles=new Set()
if(manifest.pages.length!==10)throw Error('Expected 10 artist guides')
if(!read('artist-range-guide/index.html').includes('href="/artist-karaoke-guides/"'))throw Error('Missing artist hub navigation')
if(!read('song-range-index/index.html').includes('href="/artist-karaoke-guides/"'))throw Error('Missing song index navigation')
for(const p of manifest.pages){
  const html=read(p.path.slice(1)+'index.html')
  const title=/<title>([^<]+)<\/title>/.exec(html)?.[1]
  if(!title||titles.has(title))throw Error('Duplicate/missing page title '+p.artist)
  titles.add(title)
  if(!html.includes('rel="canonical"')||!html.includes('application/ld+json')||!sitemap.includes('<loc>https://kimikey-app.vercel.app'+p.path+'</loc>'))throw Error('Incomplete SEO metadata '+p.artist)
  if(p.songs.length!==12)throw Error('Expected 12 verifiable tracks for '+p.artist)
  for(const s of p.songs){
    if(!verified.has(p.artist+'|'+s.title))throw Error('Unsourced song on guide '+p.artist+' / '+s.title)
    if(!html.includes('href="'+s.href+'"')||!fs.existsSync(path.join(root,s.href,'index.html')))throw Error('Broken catalog link '+s.href)
  }
}
if(!sitemap.includes('<loc>https://kimikey-app.vercel.app/artist-karaoke-guides/</loc>'))throw Error('Guide index absent from sitemap')
console.log('Artist intent guide checks passed: '+manifest.pages.length+' unique pages and '+manifest.pages.reduce((n,p)=>n+p.songs.length,0)+' sourced links')
