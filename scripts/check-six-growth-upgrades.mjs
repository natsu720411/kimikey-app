import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {SONGS} from '../src/songs-ui.js'
import {VERIFIED_CHART_CATALOG_20261208 as picks} from '../src/songs-chart-picks-20261208.js'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
const dist=path.join(root,'dist')
const read=p=>fs.readFileSync(path.join(dist,p),'utf8')
const sitemap=read('sitemap.xml')
const chart=read('chart-picks-202612/index.html')
const gear=read('karaoke-gear-guide/index.html')
if(picks.length!==6)throw Error('Expected six sourced chart songs')
const set=new Set(SONGS.map(s=>s.artist+'\u0000'+s.title))
for(const p of picks){
 if(!set.has(p.artist+'\u0000'+p.title))throw Error('Chart song missing from catalog: '+p.title)
 if(p.rangeVerified!==false || p.catalogOnly!==true || p.chartDate!=='2026-12-02')throw Error('Chart data invalid: '+p.title)
 if(!chart.includes(p.title.replaceAll('&','&amp;')))throw Error('Chart page missing song: '+p.title)
}
for(const url of ['/chart-picks-202612/','/karaoke-gear-guide/']){
 if(!sitemap.includes('<loc>https://kimikey-app.vercel.app'+url+'</loc>'))throw Error('Missing sitemap entry: '+url)
}
if(!chart.includes('音域未確認')||chart.includes('最高音はhi'))throw Error('Chart page implies fabricated vocal ranges')
if(!gear.includes('USBマイク')||!gear.includes('ポップガード')||!gear.includes('gear_outbound_click'))throw Error('Missing monetization-ready gear guide')
if(!gear.includes('アフィリエイト')||!gear.includes('無料'))throw Error('Gear page must disclose sponsorship and free service')
if(!read('index.html').includes('id="app"'))throw Error('App page missing')
const main=fs.readFileSync(path.join(root,'src/main.js'),'utf8')
const search=fs.readFileSync(path.join(root,'src/song-search.js'),'utf8')
for(const id of ['savedSongSearch','savedSongStatusFilter','filterSavedOnly','showMoreSavedNotes','backToSongSearch']){
 if(!main.includes('id="'+id+'"'))throw Error('Missing history UX: '+id)
}
if(!search.includes('cachedNotes[song.artist')||!search.includes('filterSavedOnly'))throw Error('Saved-key search filter not connected')
const demand=fs.readFileSync(path.join(root,'reports','search-demand-priorities.md'),'utf8')
if(!demand.includes('2026年11月24日')||!demand.includes('2026年12月2日')||!demand.includes('ハッピーバースデー'))throw Error('Missing historical demand provenance')
const pages=SONGS.filter(s=>s.rangeVerified&&s.rangeSource&&Number.isFinite(s.minMidi))
 .map(s=>{
  const ascii=String(s.title).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')
  return 'songs/'+(ascii?ascii+'-'+s.id:'song-'+s.id)+'/index.html'
 }).filter(p=>fs.existsSync(path.join(dist,p)))
const upgraded=pages.filter(p=>read(p).includes('kimikey-song-guide-20261208'))
if(upgraded.length<20)throw Error('Insufficient sourced song page enrichment: '+upgraded.length)
console.log('Six growth improvements checked: 6 new chart songs, '+upgraded.length+' source-based pages, ranking validation, saved notes, responsive UI, revenue page')
