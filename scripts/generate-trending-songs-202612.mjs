import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {SONGS as base} from '../src/songs.js'
import {CATALOG_500_SONGS as oldA} from '../src/songs-catalog-500.js'
import {CATALOG_500_2_SONGS as oldB} from '../src/songs-catalog-500-2.js'
import {TRENDING_SONGS_20261205 as latest} from '../src/songs-trending-20261205.js'
import {CATALOG_ALL_SONGS as fullCatalog} from '../src/songs-catalog-all.js'
import {VERIFIED_RANGE_ALL as verified} from '../src/songs-verified-all.js'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
const pub=path.join(root,'public'),SITE='https://kimikey-app.vercel.app',route='/trending-songs-202612/'
const key=s=>s.artist+'\u0000'+s.title
const normal=s=>String(s).normalize('NFKC').toLowerCase().replace(/[\s・･._\-‐‑–—'’"“”!?！？。、「」()（）&＋+]/g,'')
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const old=[...base,...oldA,...oldB]
const seen=new Set(old.map(s=>normal(s.artist)+'\u0000'+normal(s.title)))
if(latest.length!==14)throw Error('Expected 14 December songs')
for(const s of latest){
 const id=normal(s.artist)+'\u0000'+normal(s.title)
 if(seen.has(id))throw Error('Existing/duplicate song re-added: '+key(s))
 if(s.rangeVerified!==false||s.catalogOnly!==true||s.lowLabel!=null||s.highLabel!=null||s.rangeSource!=null||!s.artist||!s.title||!Number.isInteger(s.chartRank)||!/^https:\/\//.test(s.chartSource))
  throw Error('Unsafe chart song: '+key(s))
 seen.add(id)
}
const chartLabel=s=>s.chartType==='single-release'?'Billboard週間シングル・11月25日発売の両A面シングルが'+s.chartRank+'位'
 :s.chartType==='hotshot'?'Billboard JAPAN Hot Shot Songs・12月2日公開／'+s.chartRank+'位'
 :s.chartType==='hot100'?'Billboard JAPAN Hot 100・12月2日公開／'+s.chartRank+'位'
 :s.chartType==='streaming'?'オリコン週間ストリーミング・12月7日付／'+s.chartRank+'位'
 :'Billboard先ヨミ・12月4日公開／暫定'+s.chartRank+'位'
const cards=latest.map(s=>
 '<li><div class="song"><a class="song-name" href="/?search='+encodeURIComponent(s.artist+' '+s.title)+'">'+esc(s.title)+'</a><span class="tag">音域未確認</span></div>'+
 '<p class="artist">'+esc(s.artist)+(s.year===2025?'（2025年発表・再ヒット）':'')+'</p>'+
 '<p class="source"><a href="'+esc(s.chartSource)+'" target="_blank" rel="noopener noreferrer">'+esc(chartLabel(s))+'</a></p>'+
 '<a class="go" href="/?search='+encodeURIComponent(s.artist+' '+s.title)+'">キミキーで検索する →</a></li>'
).join('\n')
const css='*{box-sizing:border-box}body{margin:0;background:#f6f8fc;color:#172238;font-family:system-ui,-apple-system,sans-serif;line-height:1.7}main{max-width:900px;margin:25px auto 55px;padding:0 15px}article{background:white;border-radius:18px;padding:clamp(16px,4vw,30px)}h1{font-size:clamp(1.5rem,4vw,2rem);line-height:1.4}a{color:#2055a1}nav{margin-bottom:15px}.lead{color:#43556b}.note{padding:15px;border-radius:12px;background:#f0f4fc;margin:18px 0}ul{list-style:none;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}li{border:1px solid #dbe4f3;background:#fbfcff;border-radius:13px;padding:15px}.song{display:flex;justify-content:space-between;align-items:center;gap:7px;flex-wrap:wrap}.song-name{font-weight:750;font-size:1.08rem}.artist{margin:5px 0;color:#354965}.source{margin:5px 0 10px;font-size:.83rem}.tag{padding:3px 7px;border-radius:20px;background:#fff0d5;color:#85591a;font-size:.73rem}.go{font-weight:700;font-size:.87rem}@media(max-width:650px){ul{grid-template-columns:1fr}}'
const html='<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
 '<title>2026年12月の人気新曲・注目曲14選｜キミキー</title>'+
 '<meta name="description" content="2026年12月上旬のBillboard JAPAN・オリコンのランキングから未登録14曲を追加。新曲・再ヒット曲を検索でき、音域確認状況も分かります。">'+
 '<meta name="robots" content="index,follow"><link rel="canonical" href="'+SITE+route+'"><style>'+css+'</style></head><body>'+
 '<main><nav><a href="/">🎤 キミキー</a> / <a href="/songs/">曲別音域一覧</a> / 12月の人気曲</nav><article>'+
 '<h1>2026年12月の人気新曲・注目曲14選</h1>'+
 '<p class="lead">12月2日公開のBillboard JAPAN Hot 100、12月7日付オリコン週間ストリーミング、12月4日の速報から未登録曲を選びました。</p>'+
 '<p class="note">今回の14曲はすべて<strong>曲名検索に対応</strong>しています。最低音・最高音は出典がないため推測せず「音域未確認」と表示します。INI「Present」は2025年発表ですが、現在の再ヒット曲として収録。速報の暫定順位は週間確定順位ではありません。</p>'+
 '<ul>'+cards+'</ul>'+
 '<h2>すでにキミキーに登録済みの人気曲</h2>'+
 '<p>今回のランキング上位では、Ayumu Imazu「結び」とEBiDAN「Yes! 東京」は既存の曲データがあるため重複追加していません。<a href="/?search='+encodeURIComponent('Ayumu Imazu 結び')+'">「結び」を検索</a>／<a href="/?search='+encodeURIComponent('Yes! 東京')+'">「Yes! 東京」を検索</a></p>'+

 '<p><a href="/">音域を測定する</a> ・ <a href="/song-range-index/">音域確認済み曲を探す</a> ・ <a href="/latest-chart-songs/">11月の追加曲を見る</a></p>'+
 '</article></main></body></html>'
const dir=path.join(pub,'trending-songs-202612')
fs.mkdirSync(dir,{recursive:true})
fs.writeFileSync(path.join(dir,'index.html'),html,'utf8')
const total=new Set([...base,...fullCatalog].map(key)).size
fs.writeFileSync(path.join(pub,'trending-songs-stats.json'),JSON.stringify({checkedAt:'2026-12-05',chartDate:'2026-12-02',addedSongs:latest.length,searchableSongs:total,verifiedSongs:verified.length},null,2)+'\n','utf8')
for(const relative of ['songs/index.html','song-range-index/index.html','latest-chart-songs/index.html']){
 const file=path.join(pub,relative)
 let body=fs.readFileSync(file,'utf8')
 if(!body.includes('href="'+route+'"')){
  if(!body.includes('</main>'))throw Error('Generated page missing main: '+relative)
  const banner='<section class="december-new-songs"><h2>2026年12月の新着曲</h2><p><a href="'+route+'">人気の新曲・注目曲14曲を探す</a>（音域は確認後に登録）</p></section>'
  body=body.replace('</main>',banner+'</main>')
  fs.writeFileSync(file,body,'utf8')
 }
}
const sitemapPath=path.join(pub,'sitemap.xml')
let sitemap=fs.readFileSync(sitemapPath,'utf8')
if(!sitemap.includes('<loc>'+SITE+route+'</loc>'))
 sitemap=sitemap.replace('</urlset>','<url><loc>'+SITE+route+'</loc><changefreq>weekly</changefreq></url>\n</urlset>')
fs.writeFileSync(sitemapPath,sitemap,'utf8')
console.log('December chart: '+latest.length+' newly searchable, '+total+' total; verified ranges unchanged '+verified.length)
