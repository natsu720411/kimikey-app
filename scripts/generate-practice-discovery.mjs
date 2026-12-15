import fs from 'node:fs'
import {SONGS} from '../src/songs-ui.js'
const pub='public',site='https://kimikey-app.vercel.app'
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const key=s=>s.artist+'\u0000'+s.title
const known=new Map(SONGS.map(s=>[key(s),s])),byId=new Map(SONGS.map(s=>[String(s.id),s]))
const path=s=>{const slug=s.title.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');return '/songs/'+(slug?slug+'-'+s.id:'song-'+s.id)+'/'}
const exists=route=>fs.existsSync(pub+route+'index.html')
const safe=s=>s?.rangeVerified===true&&Number.isFinite(s.minMidi)&&Number.isFinite(s.maxMidi)&&s.minMidi<=s.maxMidi&&/^https:\/\//.test(s.rangeSource||'')
const a=(url,label)=>'<a href="'+esc(url)+'">'+esc(label)+'</a>'
const find=(artist,title)=>known.get(artist+'\u0000'+title)
const songLink=(artist,title)=>{
 const s=find(artist,title),url=s&&exists(path(s))?path(s):'/?search='+encodeURIComponent(artist+' '+title)
 const range=safe(s)?'（'+esc(s.lowLabel)+'〜'+esc(s.highLabel)+'）':s?'（音域未確認）':'（収録状況は検索でご確認ください）'
 return a(url,artist+'「'+title+'」')+range
}
const css='*{box-sizing:border-box}body{margin:0;background:#f6f8fc;color:#23344a;font:16px/1.8 system-ui,sans-serif}main{max-width:820px;margin:20px auto;padding:24px;background:white;border-radius:16px}a{color:#245b9d}h1{font-size:clamp(24px,4.6vw,34px)}li{margin:10px 0}nav{display:flex;flex-wrap:wrap;gap:12px}.cta{display:inline-block;min-height:44px;padding:10px;border-radius:8px;background:#e7f1ff}@media(max-width:600px){main{margin:10px;padding:16px}}'
const nav='<nav>'+a('/original-key-fit/','原キーランキング')+a('/song-range-index/','曲別音域一覧')+a('/vocal-range-check/','音域測定')+a('/artist-karaoke-guides/','アーティスト別ガイド')+'</nav>'
const pages=[
 {route:'/karaoke-key-cross-voice/',title:'男性曲を女性が・女性曲を男性が歌うときのキー調整',desc:'性別だけでキーを決めず、最低音と最高音を比較して原キー・キー変更・オクターブ下を試す方法。',body:'<h2>男性曲を女性が歌うとき</h2><p>低音が出しにくい場合はキーを上げると最低音も上がりますが、最高音も上がります。原曲が低いという理由だけで決めず、両方の音域を確認しましょう。</p><h2>女性曲を男性が歌うとき</h2><p>高音が苦しい場合はキーを下げる選択肢があります。ただし最低音が低くなりすぎることもあります。オクターブ下では全音が12半音下がります。</p><h2>具体例（架空の音域）</h2><p>曲の音域がC4〜G5、快適音域がG3〜D5なら、-5で曲の範囲はG3〜D5になります。性別ではなく測定音域に基づく計算例です。</p><p>原曲の声区・息継ぎ・メロディーの違いにより、歌いやすさは異なります。</p>'},
 {route:'/seasonal-karaoke/',title:'季節・場面別カラオケ選曲｜春夏秋冬・忘年会',desc:'季節や場面に合わせた選曲例。曲の最低音・最高音や自分のキーを確認して選びましょう。',body:'<p>季節に合わせた編集部の選曲例です。人気順や歌唱難易度の順位ではありません。</p>'+[['春・卒業','レミオロメン','3月9日'],['夏','ゆず','夏色'],['秋','スピッツ','楓'],['冬・年末','桑田佳祐','白い恋人達'],['冬・クリスマス','back number','クリスマスソング']].map(([label,artist,title])=>'<h2>'+esc(label)+'</h2><p>'+songLink(artist,title)+'</p>').join('')+'<h2>忘年会・新年会での選曲</h2><p>人数や会場に合わせて、無理なく歌える音域の曲を先に用意しましょう。マイセットリストで順番を保存できます。</p>'},
 {route:'/tiktok-music-2026/',title:'TikTok 2026年人気曲 日本年間ランキング上位4曲の音域・キー',desc:'TikTokが2026年12月7日に発表した日本年間人気曲の上位4曲を、曲検索・確認済み音域と一緒に紹介。',body:'<p>2026年12月7日にTikTok公式が発表した日本の年間TOP SONGS上位4曲です。週間チャートとは異なります。</p><ol>'+[['サカナクション','夜の踊り子'],['M!LK','爆裂愛してる'],['M!LK','好きすぎて滅！'],['きゃりーぱみゅぱみゅ','キミに100パーセント']].map(([artist,title])=>'<li>'+songLink(artist,title)+'</li>').join('')+'</ol><p>出典：<a href="https://newsroom.tiktok.com/the-year-on-tiktok-2026-in-music?lang=ja-JP" rel="noopener noreferrer" target="_blank">TikTok公式 The Year on TikTok 2026 in Music</a>。音域未確認の曲は推測しません。曲の人気と歌いやすさは別です。</p><p>'+a('/trending-songs-202612/','12月の公式音楽チャート特集')+'</p>'}
]
let sitemap=fs.readFileSync(pub+'/sitemap.xml','utf8')
for(const p of pages){
 const url=site+p.route
 fs.mkdirSync(pub+p.route,{recursive:true})
 fs.writeFileSync(pub+p.route+'index.html','<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(p.title)+'｜キミキー</title><meta name="description" content="'+esc(p.desc)+'"><link rel="canonical" href="'+url+'"><style>'+css+'</style></head><body><main>'+a('/','キミキー')+'<h1>'+esc(p.title)+'</h1><p><a class="cta" href="/">音域を測って自分に合うキーを確認する</a></p>'+p.body+nav+'</main></body></html>')
 if(!sitemap.includes('<loc>'+url+'</loc>'))sitemap=sitemap.replace('</urlset>','<url><loc>'+url+'</loc><changefreq>monthly</changefreq></url>\n</urlset>')
}
fs.writeFileSync(pub+'/sitemap.xml',sitemap)
const marker='<!-- kimikey-practice-discovery-v1 -->'
function append(route,block){
 if(!exists(route))return false
 const filename=pub+route+'index.html';let html=fs.readFileSync(filename,'utf8')
 if(html.includes(marker))return false
 const end=html.includes('</article>')?'</article>':html.includes('</main>')?'</main>':null
 if(!end)return false
 fs.writeFileSync(filename,html.replace(end,marker+block+end));return true
}
for(const route of ['/song-range-index/','/original-key-fit/','/trending-songs-202612/'])append(route,'<section><h2>場面・声域別にカラオケ曲を探す</h2><p>'+pages.map(p=>a(p.route,p.title)).join(' ・ ')+'</p></section>')
const verified=SONGS.filter(safe),byArtist=new Map()
for(const s of verified){if(!byArtist.has(s.artist))byArtist.set(s.artist,[]);byArtist.get(s.artist).push(s)}
let links=0
for(const s of verified){
 const route=path(s);if(!exists(route))continue
 const related=(byArtist.get(s.artist)||[]).filter(x=>x.id!==s.id&&exists(path(x))).sort((a,b)=>Math.abs(a.minMidi-s.minMidi)+Math.abs(a.maxMidi-s.maxMidi)-Math.abs(b.minMidi-s.minMidi)-Math.abs(b.maxMidi-s.maxMidi)||a.title.localeCompare(b.title,'ja')).slice(0,3)
 const detail='<section aria-label="関連曲と練習"><h2>音域が近い同じアーティストの曲</h2>'+(related.length?'<ul>'+related.map(x=>'<li>'+a(path(x),x.title)+'（'+esc(x.lowLabel)+'〜'+esc(x.highLabel)+'）</li>').join('')+'</ul>':'<p>同じアーティストの確認済み関連曲はまだありません。</p>')+'<p>'+a('/?song='+encodeURIComponent(s.id),'この曲のキーを診断')+' ・ '+a('/original-key-fit/','原キーで音域内に収まる曲を探す')+'</p></section>'
 if(append(route,detail))links++
}
// Latest measured priority: ray page. Do not repeatedly rewrite existing title, canonical or data.
const ray=byId.get('620')
if(safe(ray)&&ray.title.toLowerCase()==='ray'&&exists('/songs/ray-620/')){
 const filename=pub+'/songs/ray-620/index.html'
 let html=fs.readFileSync(filename,'utf8')
 const m='<!-- gsc-ray-20261215 -->'
 if(!html.includes(m))html=html.replace(/(<\/h1>)/i,'$1'+m+'<aside style="padding:12px;border:1px solid #ccd8e6;border-radius:12px"><strong>'+esc(ray.artist)+'「'+esc(ray.title)+'」の音域：'+esc(ray.lowLabel)+'〜'+esc(ray.highLabel)+'</strong><p>原キーで歌えるかは、最低音と最高音を自分の音域と比較して確認できます。</p>'+a('/?song=620','rayのキーを診断')+' ・ '+a('/original-key-fit/','原キーの曲の探し方')+'</aside>')
 fs.writeFileSync(filename,html)
 console.log('GSC ray intent block: source-confirmed range and CTA')
}else console.log('GSC ray intent skipped: source or expected page missing')
console.log('Practice discovery: '+pages.length+' new guides, '+links+' existing song pages with verified internal links')
