import {filterHtml,filterScript} from './shortlist-filter.mjs'
import {reviewedMatch} from '../src/reviewed-dec.js'
import {noteMidi,allowedProvider,registerDetails} from '../src/range-registers.js'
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
if(!batch.length||batch.length>SONGS.length-2500)throw Error('Unexpected batch-34 length: '+batch.length)
if(new Set(batch.map(key)).size!==batch.length)throw Error('Duplicate new song sources')
const verified=batch.map(s=>{
 const original=known.get(key(s))
 if(!original||original.rangeVerified!==true||original.lowLabel!==s.lowLabel||original.highLabel!==s.highLabel||
   !Number.isFinite(original.minMidi)||!Number.isFinite(original.maxMidi)||original.minMidi>original.maxMidi||
   (!/^https:\/\/(?:voice-key\.news|kkti\.app|w\.atwiki\.jp|www\.music-key\.com|kimikey-app\.vercel\.app)\//.test(s.rangeSource)&&!reviewedMatch(s)&&!allowedProvider(s)&&!(s.rangeMethod==='individual-public-fact-reviewed'&&((s.artist==='[Alexandros]'&&s.title==='12/26以降の年末ソング'&&s.rangeSource==='https://vocal-range.com/archives/post-11939.html')||(s.artist==='Ado'&&s.title==='わたしに花束'&&s.rangeSource==='https://vocal-range.com/archives/post-15863.html')))))
   throw Error('Unverified or mismatched imported song: '+key(s))
 return {...original,rangeSource:s.rangeSource,slug:slug(original)}
})
const css='main{overflow-wrap:anywhere}summary{cursor:pointer;padding:12px 0;font-weight:bold;color:#245da4}table{width:100%;border-collapse:collapse;text-align:center}td,th{padding:6px 2px;border-bottom:1px solid #dce7f5}thead,tr.original{background:#eaf2fc}*{box-sizing:border-box}body{margin:0;background:#f6f8fc;color:#253247;font:16px/1.8 system-ui,-apple-system,sans-serif}.wrap{max-width:980px;margin:24px auto;padding:0 14px 65px}.card{background:white;border-radius:18px;padding:clamp(18px,4vw,30px)}a{color:#245da4}h1{font-size:clamp(24px,4.5vw,33px);line-height:1.45}.range{display:flex;flex-wrap:wrap;gap:14px;margin:20px 0}.range div{flex:1;min-width:185px;border:1px solid #dce7f5;background:#f5f9ff;border-radius:13px;padding:15px}.range strong{display:block;font-size:28px;color:#1d548d}.note{font-size:13px;color:#53647b}.btn{display:inline-block;margin:6px 8px 6px 0;padding:10px 13px;background:#eaf2fc;border-radius:10px;min-height:44px;text-decoration:none;font-weight:700}.songs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.song{display:block;padding:11px;border:1px solid #dfe8f5;border-radius:12px;text-decoration:none;color:inherit}.song strong{display:block;overflow-wrap:anywhere}.song small{display:block;font-size:14px;color:#526988}@media(max-width:650px){.songs{grid-template-columns:1fr}}'
let sitemap=fs.readFileSync(path.join(pub,'sitemap.xml'),'utf8')
const urls=[]
function savePage(rel,html){
 const file=path.join(pub,rel,'index.html')
 fs.mkdirSync(path.dirname(file),{recursive:true})
 fs.writeFileSync(file,html,'utf8')
 const url=SITE+'/'+rel+'/'
 if(!sitemap.includes('<loc>'+url+'</loc>'))urls.push(url)
}
const link=s=>'<a class="song" href="/songs/'+s.slug+'/">'+escape(s.artist)+' ｜ '+escape(s.title)+' <small>'+s.lowLabel+'〜'+s.highLabel+'</small></a>'
function keyTable(song){
 const rows=Array.from({length:13},(_,i)=>{
  const shift=i-6
  const label=shift===0?'原曲':shift>0?'+'+shift:String(shift)
  return '<tr'+(shift===0?' class="original"':'')+'><th scope="row">'+label+'</th><td>'+midiLabel(song.minMidi+shift)+'</td><td>'+midiLabel(song.maxMidi+shift)+'</td></tr>'
 })
 return '<details><summary>キー別の最低音・最高音を見る（−6〜＋6）</summary><table><caption>原曲から半音ずつ移調した音域</caption><thead><tr><th>キー</th><th>最低音</th><th>最高音</th></tr></thead><tbody>'+rows.join('')+'</tbody></table></details>'
}
function nearby(song){
 const peers=verified.filter(s=>s!==song&&Math.abs(s.minMidi-song.minMidi)<=2&&Math.abs(s.maxMidi-song.maxMidi)<=2)
 const distance=s=>Math.abs(s.minMidi-song.minMidi)+Math.abs(s.maxMidi-song.maxMidi)
 const list=peers.sort((a,b)=>distance(a)-distance(b)).slice(0,4)
 return '<section><h2>キーを変えると？</h2><p>−2なら '+midiLabel(song.minMidi-2)+'〜'+midiLabel(song.maxMidi-2)+'、＋2なら '+midiLabel(song.minMidi+2)+'〜'+midiLabel(song.maxMidi+2)+'。低い音も一緒に動きます。</p>'+keyTable(song)+
 (list.length?'<h2>最低音・最高音がともに2半音以内の曲</h2><div class="songs">'+list.map(link).join('')+'</div>':'')+
 '<p><a href="/range-shortlist/">最高音別・歌手別に探す</a> ／ <a href="/range-shortlist/?artist='+encodeURIComponent(song.artist)+'#by-high">'+escape(song.artist)+'の曲をキー別に比較</a> ／ <a href="/#familiar">歌えた曲から診断</a></p>'+
 (song.reviewDate?'<p>出典照合日 '+song.reviewDate+'</p>':'')+
 '<a rel="nofollow" href="https://github.com/natsu720411/kimikey-app/issues/new?title='+encodeURIComponent('音域の訂正依頼 '+song.artist+' '+song.title)+'&amp;body='+encodeURIComponent('修正したい音域と根拠URLをご記入ください。個人情報は含めないでください。')+'">音域の訂正を提案（GitHub）</a></section>'
}
function page(song,index){
 const url=SITE+'/songs/'+song.slug+'/'
 const title=song.title+'（'+song.artist+'）の音域｜最低音'+song.lowLabel+'・最高音'+song.highLabel+'・カラオケキー｜キミキー'
 const desc=song.artist+'「'+song.title+'」の音域の目安は最低音'+song.lowLabel+'、最高音'+song.highLabel+'。'+
  (song.chestHighLabel&&song.falsettoHighLabel?'地声最高音は'+song.chestHighLabel+'、裏声最高音は'+song.falsettoHighLabel+'。':'')+
  'キーを2つ下げると'+midiLabel(song.minMidi-2)+'〜'+midiLabel(song.maxMidi-2)+'。−6〜＋6の早見表で歌いやすいキーを探せます。'
 const hub=hubNumber(index)
 const r=registerDetails(song)
 const registerBlock='<section id="register-evidence"><h2>地声・裏声の音域</h2><p>地声最低音：'+escape(r?.chestLowLabel??'未確認')+' ／ 地声最高音：'+escape(r?.chestHighLabel??'未確認')+' ／ 裏声最高音：'+escape(r?.falsettoHighLabel??'未確認')+' ／ フェイク最高音：'+escape(song.adLibHighLabel??'未確認')+(song.adLibExampleLabel?' ／ フェイクの使用例：'+escape(song.adLibExampleLabel)+'（最高音は未確認）':'')+'</p><p class="note">フェイクは装飾的な歌い回しで、通常の音域と分けて表示します。未確認は、音が存在しないという意味ではありません。'+(allowedProvider(song)?' 提供元：'+escape(song.rangeProvider):'')+'</p></section>'
 return '<!doctype html><html lang="ja"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escape(title)+'</title><meta name="description" content="'+escape(desc)+'"><meta name="robots" content="index,follow"><link rel="canonical" href="'+url+'"><meta property="og:image" content="'+SITE+'/og-image.png"><style>'+css+'</style></head><body><main class="wrap"><a href="/" class="btn">🎤 キミキー</a><article class="card"><h1>'+escape(song.title)+'（'+escape(song.artist)+'）の音域</h1><p>'+(song.rangeMethod==='published-vocaloid-range'?'合成音声の最低音・最高音です。人の地声・裏声の区別は付けていません。':song.rangeMethod==='published-song-analysis'?'公開された楽曲解析の最低音・最高音です。コーラスなどを含む場合があり、主旋律の地声・裏声の区分は未確認です。':song.rangeMethod==='independent-audio-reviewed'?'利用許諾のある音源を独自解析し、人による確認を経た最低音・最高音の参考値です。':'公開されているアーティスト別の曲単位音域表から確認した最低音・最高音です。地声と裏声のうち高い方を最高音として掲載しています。音域は参照元や歌い方により異なる場合があります。')+'</p><div class="range"><div>最低音<strong>'+song.lowLabel+'</strong>'+midiLabel(song.minMidi)+'</div><div>最高音<strong>'+song.highLabel+'</strong>'+midiLabel(song.maxMidi)+'</div></div>'+registerBlock+nearby(song)+'<p>音域幅：約'+(song.maxMidi-song.minMidi)+'半音</p><p><a class="btn" href="/?song='+encodeURIComponent(song.id)+'">自分の声域と比較してキーを調べる</a><a class="btn" href="/vocal-range-check/">音域測定を始める</a></p><p class="note">参考：<a target="_blank" rel="nofollow noopener noreferrer" href="'+escape(song.rangeSource)+'">曲の音域データ参照元</a>。音程はあくまで原曲の目安です。</p><p><a href="/popular-song-ranges-'+hub+'/">音域追加・第'+hub+'弾の一覧へ</a>　<a href="/song-range-index/">すべての確認済み曲一覧へ</a></p></article></main></body></html>'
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
 const html='<!doctype html><html lang="ja"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escape(title)+'</title><meta name="description" content="'+escape(part.slice(0,3).map(s=>s.artist+'「'+s.title+'」').join('、'))+'など'+part.length+'曲の最低音と最高音を出典付きで確認。カラオケのキー診断にも進めます。"><meta name="robots" content="index,follow"><link rel="canonical" href="'+url+'"><style>'+css+'</style></head><body><main class="wrap"><a href="/" class="btn">🎤 キミキー</a><article class="card"><h1>最低音・最高音の追加 第'+number+'弾（'+part.length+'曲）</h1><p>曲名・アーティストを照合し、音域表から確認できた新しい音域情報です。歌唱方法や裏声の有無によって値は異なります。</p>'+content+'<p><a href="/song-range-index/">← 確認済み曲の音域一覧に戻る</a></p></article></main></body></html>'
 savePage('popular-song-ranges-'+number,html)
}
const byArtist=new Map(),byHigh=new Map()
const complete=SONGS.filter(s=>s.rangeVerified).map(s=>({...s,slug:slug(s)}))
for(const s of complete){
 for(const [map,key] of [[byArtist,s.artist],[byHigh,s.maxMidi]]){
  if(!map.has(key))map.set(key,[])
  map.get(key).push(s)
 }
}
// Use static anchors so the shortcuts also work without client-side JavaScript.
const jump='<nav aria-label="選曲の近道"><a class="btn" href="#by-high">最高音から探す</a><a class="btn" href="#by-artist">歌手から探す</a><a class="btn" href="#recent">追加曲を見る</a></nav>'
const recent='<h2 id="recent">最近音域を確認した曲</h2><div class="songs">'+verified.slice(-12).reverse().map(link).join('')+'</div>'
const group=(heading,list)=>'<details data-label="'+escape(heading)+'"><summary>'+escape(heading)+'（'+list.length+'曲）</summary><div class="songs">'+list.slice().sort((a,b)=>a.maxMidi-b.maxMidi||b.minMidi-a.minMidi) .map(s=>link(s).replace('<a ', '<a '+(s.chestHighLabel?'data-chest="'+noteMidi(s.chestHighLabel)+'" ':'')+(s.falsettoHighLabel?'data-falsetto ':'')+(s.adLibHighLabel?'data-adlib ':s.adLibExampleLabel?'data-example ':'')+'data-min="'+s.minMidi+'" data-max="'+s.maxMidi+'" ')).join('')+'</div></details>'
const groups=[...byHigh].sort(([a],[b])=>a-b).map(([n,l])=>group(l[0].highLabel+' / '+midiLabel(n),l))
const artists=[...byArtist].filter(([,l])=>l.length>=3).sort(([a],[b])=>a.localeCompare(b,'ja')).map(([a,l])=>group(a,l))
savePage('range-shortlist','<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>カラオケの音域検索｜地声最高音と声域から歌いやすい曲・キーを探す｜キミキー</title><link rel="canonical" href="'+SITE+'/range-shortlist/"><meta name="description" content="曲名・歌手名で検索し、自分の最低音・最高音とカラオケのキー（−6〜＋6）を指定して、音域に収まる曲を絞り込めます。自動モードでは原曲に最も近いキーと移調後の最低音・最高音を曲別に表示します。地声最高音の上限も設定でき、裏声・フェイクの記載で絞り込めます。"><style>'+css+'[hidden]{display:none!important}#voice-filter label{display:inline-block;margin:4px;max-width:calc(100% - 8px)}#voice-filter select,#voice-filter button{font:inherit;min-height:44px;padding:6px;border-radius:8px;border:1px solid #9cb3ce;background:white;color:#183965}summary{padding:12px;cursor:pointer;border-bottom:1px solid #ddd}</style></head><body><main class="wrap"><a href="/">キミキー</a><h1>高音が苦手な人のカラオケ選曲</h1>'+jump+'<p>このページでは音域を確認した'+complete.length+'曲を掲載。まず歌えた曲と同じ最高音を探し、最低音も届くか確認しましょう。音の頻度やテンポによっても難しさは変わります。</p><a href="/#familiar">普段歌える曲から診断する</a><h2>高音を抑えたいとき（最高音G4以下・音域幅15半音以内）</h2>'+complete.filter(s=>s.maxMidi<=67&&s.maxMidi-s.minMidi<=15).slice(0,10).map(link).join('')+'<h2>曲ごとのキーを調べる</h2><p><a href="/songs/hey-kids-10210/">狂乱 Hey Kids!!</a> ／ <a href="/songs/heya-392/">IVE「HEYA」</a> ／ <a href="/songs/hi-five-868/">Superfly「Hi-Five」</a> ／ <a href="/songs/song-446/">Vaundy「花占い」</a></p>'+recent+'<h2 id="by-high">最高音別</h2>'+filterHtml(complete,midiLabel)+'<div id="pitch-groups">'+groups.join('')+'</div>'+filterScript+'<h2 id="by-artist">歌手別・最高音が低い順（3曲以上）</h2>'+artists.join('')+'</main></body></html>')
if(urls.length) sitemap=sitemap.replace('</urlset>',urls.map(url=>'<url><loc>'+url+'</loc><changefreq>monthly</changefreq><priority>0.7</priority></url>').join('\n')+'\n</urlset>')
fs.writeFileSync(path.join(pub,'sitemap.xml'),sitemap,'utf8')
console.log('New sourced range pages (batch 34): '+verified.length+' songs, '+Math.ceil(verified.length/100)+' crawl hubs, '+urls.length+' new sitemap URLs')
