import {allowedProvider,registerDetails} from '../src/range-registers.js'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { SONGS } from '../src/songs-ui.js'
import { VERIFIED_RANGE_BATCH_34 as batch } from '../src/songs-verified-batch-34.js'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
const pub=path.join(root,'public')
const SITE='https://kimikey-app.vercel.app'
const key=s=>s.artist+'\u0000'+s.title
const known=new Map(SONGS.map(s=>[key(s),s]))
const noteNames=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']
const midiLabel=midi=>noteNames[((midi%12)+12)%12]+(Math.floor(midi/12)-1)
const escape=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const slug=s=>{
 const ascii=String(s.title).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')
 return ascii?ascii+'-'+s.id:'song-'+s.id
}
const hubNumber=i=>40+Math.floor(i/100)
if(!batch.length||batch.length>2500)throw Error('Unexpected batch-33 length: '+batch.length)
if(new Set(batch.map(key)).size!==batch.length)throw Error('Duplicate new song sources')
const verified=batch.map(s=>{
 const original=known.get(key(s))
 if(!original||original.rangeVerified!==true||original.lowLabel!==s.lowLabel||original.highLabel!==s.highLabel||
   !Number.isFinite(original.minMidi)||!Number.isFinite(original.maxMidi)||original.minMidi>original.maxMidi||
   (!/^https:\/\/(?:voice-key\.news|kkti\.app|w\.atwiki\.jp|www\.music-key\.com|kimikey-app\.vercel\.app)\//.test(s.rangeSource)&&!allowedProvider(s)&&!(s.rangeMethod==='individual-public-fact-reviewed'&&((s.artist==='[Alexandros]'&&s.title==='12/26以降の年末ソング'&&s.rangeSource==='https://vocal-range.com/archives/post-11939.html')||(s.artist==='Ado'&&s.title==='わたしに花束'&&s.rangeSource==='https://vocal-range.com/archives/post-15863.html')))))
   throw Error('Unverified or mismatched imported song: '+key(s))
 return {...original,rangeSource:s.rangeSource,slug:slug(original)}
})
const css='*{box-sizing:border-box}body{margin:0;background:#f6f8fc;color:#253247;font:16px/1.8 system-ui,-apple-system,sans-serif}.wrap{max-width:980px;margin:24px auto;padding:0 14px 65px}.card{background:white;border-radius:18px;padding:clamp(18px,4vw,30px)}a{color:#245da4}h1{font-size:clamp(24px,4.5vw,33px);line-height:1.45}.range{display:flex;flex-wrap:wrap;gap:14px;margin:20px 0}.range div{flex:1;min-width:185px;border:1px solid #dce7f5;background:#f5f9ff;border-radius:13px;padding:15px}.range strong{display:block;font-size:28px;color:#1d548d}.note{font-size:13px;color:#53647b}.btn{display:inline-block;margin:6px 8px 6px 0;padding:10px 13px;background:#eaf2fc;border-radius:10px;min-height:44px;text-decoration:none;font-weight:700}.songs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.song{display:block;padding:11px;border:1px solid #dfe8f5;border-radius:12px;text-decoration:none;color:inherit}.song strong{display:block;overflow-wrap:anywhere}.song small{color:#526988}@media(max-width:650px){.songs{grid-template-columns:1fr}}'
let sitemap=fs.readFileSync(path.join(pub,'sitemap.xml'),'utf8')
const urls=[]
function savePage(rel,html){
 const file=path.join(pub,rel,'index.html')
 fs.mkdirSync(path.dirname(file),{recursive:true})
 fs.writeFileSync(file,html,'utf8')
 const url=SITE+'/'+rel+'/'
 if(!sitemap.includes('<loc>'+url+'</loc>'))urls.push(url)
}
function page(song,index){
 const url=SITE+'/songs/'+song.slug+'/'
 const title=song.title+'（'+song.artist+'）の音域｜最低音'+song.lowLabel+'・最高音'+song.highLabel+'｜キミキー'
 const desc=song.artist+'「'+song.title+'」の音域の目安は最低音'+song.lowLabel+'、最高音'+song.highLabel+'。参照元を確認してキー診断に利用できます。'
 const hub=hubNumber(index)
 const r=registerDetails(song)
 const registerBlock='<section><h2>地声・裏声の音域</h2><p>地声最低音：'+escape(r?.chestLowLabel??'未確認')+' ／ 地声最高音：'+escape(r?.chestHighLabel??'未確認')+' ／ 裏声最高音：'+escape(r?.falsettoHighLabel??'未確認')+'</p><p class="note">未確認は、音が存在しないという意味ではありません。'+(allowedProvider(song)?' 提供元：'+escape(song.rangeProvider):'')+'</p></section>'
 return '<!doctype html><html lang="ja"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escape(title)+'</title><meta name="description" content="'+escape(desc)+'"><meta name="robots" content="index,follow"><link rel="canonical" href="'+url+'"><meta property="og:image" content="'+SITE+'/og-image.png"><style>'+css+'</style></head><body><main class="wrap"><a href="/" class="btn">🎤 キミキー</a><article class="card"><h1>'+escape(song.title)+'（'+escape(song.artist)+'）の音域</h1><p>'+(song.rangeMethod==='independent-audio-reviewed'?'利用許諾のある音源を独自解析し、人による確認を経た最低音・最高音の参考値です。':'公開されているアーティスト別の曲単位音域表から確認した最低音・最高音です。地声と裏声のうち高い方を最高音として掲載しています。音域は参照元や歌い方により異なる場合があります。')+'</p><div class="range"><div>最低音<strong>'+song.lowLabel+'</strong>'+midiLabel(song.minMidi)+'</div><div>最高音<strong>'+song.highLabel+'</strong>'+midiLabel(song.maxMidi)+'</div></div>'+registerBlock+'<p>音域幅：約'+(song.maxMidi-song.minMidi)+'半音</p><p><a class="btn" href="/?song='+encodeURIComponent(song.id)+'">自分の声域と比較してキーを調べる</a><a class="btn" href="/vocal-range-check/">音域測定を始める</a></p><p class="note">参考：<a target="_blank" rel="nofollow noopener noreferrer" href="'+escape(song.rangeSource)+'">曲の音域データ参照元</a>。音程はあくまで原曲の目安です。</p><p><a href="/popular-song-ranges-'+hub+'/">音域追加・第'+hub+'弾の一覧へ</a>　<a href="/song-range-index/">すべての確認済み曲一覧へ</a></p></article></main></body></html>'
}
for(let i=0;i<verified.length;i++){
 const song=verified[i]
 savePage('songs/'+song.slug,page(song,i))
}
for(let start=0;start<verified.length;start+=100){
 const part=verified.slice(start,start+100),number=hubNumber(start)
 const sections=new Map()
 for(const s of part){if(!sections.has(s.artist))sections.set(s.artist,[]);sections.get(s.artist).push(s)}
 const content=[...sections.entries()].map(([artist,list])=>'<section><h2>'+escape(artist)+'</h2><div class="songs">'+list.map(s=>'<a class="song" href="/songs/'+s.slug+'/"><strong>'+escape(s.title)+'</strong><small>'+s.lowLabel+'〜'+s.highLabel+'</small></a>').join('')+'</div></section>').join('')
 const title='出典確認済み'+part.length+'曲の最低音・最高音｜音域追加 第'+number+'弾｜キミキー'
 const url=SITE+'/popular-song-ranges-'+number+'/'
 const html='<!doctype html><html lang="ja"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escape(title)+'</title><meta name="description" content="出典付きで新しく追加した'+part.length+'曲の最低音と最高音の一覧。自分の声に合う曲のキー診断にも進めます。"><meta name="robots" content="index,follow"><link rel="canonical" href="'+url+'"><style>'+css+'</style></head><body><main class="wrap"><a href="/" class="btn">🎤 キミキー</a><article class="card"><h1>最低音・最高音の追加 第'+number+'弾（'+part.length+'曲）</h1><p>曲名・アーティストを照合し、音域表から確認できた新しい音域情報です。歌唱方法や裏声の有無によって値は異なります。</p>'+content+'<p><a href="/song-range-index/">← 確認済み曲の音域一覧に戻る</a></p></article></main></body></html>'
 savePage('popular-song-ranges-'+number,html)
}
if(urls.length) sitemap=sitemap.replace('</urlset>',urls.map(url=>'<url><loc>'+url+'</loc><changefreq>monthly</changefreq><priority>0.7</priority></url>').join('\n')+'\n</urlset>')
fs.writeFileSync(path.join(pub,'sitemap.xml'),sitemap,'utf8')
console.log('New sourced range pages (batch 34): '+verified.length+' songs, '+Math.ceil(verified.length/100)+' crawl hubs, '+urls.length+' new sitemap URLs')
