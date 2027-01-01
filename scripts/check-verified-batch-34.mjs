import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {SONGS} from '../src/songs-ui.js'
import {VERIFIED_RANGE_BATCH_34 as batch} from '../src/songs-verified-batch-34.js'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
const dist=path.join(root,'dist')
const read=p=>fs.readFileSync(path.join(dist,p),'utf8')
const sitemap=read('sitemap.xml'),index=read('song-range-index/index.html')
const lookup=new Map(SONGS.map(s=>[s.artist+'\u0000'+s.title,s]))
const slug=s=>{
 const ascii=String(s.title).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')
 return ascii?ascii+'-'+s.id:'song-'+s.id
}
if(batch.length<1||batch.length>SONGS.length-2500)throw Error('Invalid batch 34 length')
for(let i=0;i<batch.length;i++){
 const b=batch[i],s=lookup.get(b.artist+'\u0000'+b.title)
 if(!s)throw Error('New vocal range absent from catalog: '+b.title)
 const url='/songs/'+slug(s)+'/'
 const file=url.slice(1)+'index.html'
 if(!fs.existsSync(path.join(dist,file)))throw Error('Missing sourced page: '+url)
 const html=read(file)
 if(!html.includes(b.lowLabel)||!html.includes(b.highLabel)||!html.includes(b.rangeSource)||
   !html.includes('https://kimikey-app.vercel.app'+url)||
   /<meta[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html))
  throw Error('Missing source, pitch or canonical in '+url)
 if(!sitemap.includes('<loc>https://kimikey-app.vercel.app'+url+'</loc>'))
  throw Error('Missing sitemap entry for '+url)
 const hub='/popular-song-ranges-'+(40+Math.floor(i/100))+'/'
 if(!read(hub.slice(1)+'index.html').includes('href="'+url+'"'))
  throw Error('Missing related hub link: '+url)
}
for(let i=0;i<Math.ceil(batch.length/100);i++){
 const url='/popular-song-ranges-'+(40+i)+'/'
 if(!index.includes('href="'+url+'"')||!sitemap.includes('<loc>https://kimikey-app.vercel.app'+url+'</loc>')||!read(url.slice(1)+'index.html').includes('/song-range-index/'))
  throw Error('Hub is not indexed and linked '+url)
}
const files=fs.readdirSync(path.join(dist,'assets')).filter(n=>n.endsWith('.js'))
const compiled=files.map(n=>read('assets/'+n)).join('\n')
for(const s of [batch[0],batch[Math.floor(batch.length/2)],batch.at(-1)]) if(!compiled.includes(s.title))throw Error('Missing new range in client bundle: '+s.title)
console.log('New vocal range batch 34 validated: '+batch.length+' sourced ranges, '+Math.ceil(batch.length/100)+' SEO hubs and sitemap/canonicals')

const flower=read('songs/song-446/index.html')
const expected='花占い（Vaundy）の音域はmid1F〜hiD｜原キーとキー変更の目安｜キミキー'
for(const fragment of ['<title>'+expected+'</title>','property="og:title" content="'+expected+'"','id="flower-fit"','mid1D#〜hiC','mid1E〜hiC#','href="/#familiar"']){
 if(!flower.includes(fragment))throw Error('Final flower page missing '+fragment)
}
if(flower.split('id="flower-fit"').length!==2)throw Error('Duplicate flower guide')
const popular=read('popular/index.html')
if(!popular.includes('id="recent-range-picks"')||!popular.includes('最近音域を確認した曲'))throw Error('Missing popular song discovery')
console.log('Final SEO checks passed for flower-fit and recent-range-picks')
