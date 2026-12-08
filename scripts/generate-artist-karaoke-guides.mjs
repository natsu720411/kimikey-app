import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { SONGS as BASE_SONGS } from '../src/songs.js'
import { CATALOG_ALL_SONGS } from '../src/songs-catalog-all.js'
import { VERIFIED_RANGE_ALL } from '../src/songs-verified-all.js'

// Comparisons are based only on sourced low/high notes, not unverified ease-of-singing claims.
const SITE = 'https://kimikey-app.vercel.app'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pub = path.join(root, 'public')
const base = new Map(BASE_SONGS.map(s=>[s.artist+'|'+s.title,s]))
const catalog = new Map(CATALOG_ALL_SONGS.map((s,i)=>[s.artist+'|'+s.title,{...s,id:10000+i}]))
const list = [
  {artist:'Mrs. GREEN APPLE',slug:'mrs-green-apple'},
  {artist:'back number',slug:'back-number'},
  {artist:'Official髭男dism',slug:'official-higedan-dism'},
  {artist:'米津玄師',slug:'kenshi-yonezu'},
  {artist:'Vaundy',slug:'vaundy'},
  {artist:'YOASOBI',slug:'yoasobi'},
  {artist:'あいみょん',slug:'aimyon'},
  {artist:'Ado',slug:'ado'},
  {artist:'Creepy Nuts',slug:'creepy-nuts'},
  {artist:'サカナクション',slug:'sakanaction'}
]
const escapeHtml = value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const band = {low:33,mid1:45,mid2:57,hi:69,hihi:81}
const offset = {A:0,'A#':1,B:2,C:3,'C#':4,D:5,'D#':6,E:7,F:8,'F#':9,G:10,'G#':11}
function midi(label) {
  const match = /^(low|mid1|mid2|hi|hihi)([A-G]#?)$/.exec(label)
  if (!match) throw Error('Invalid sourced pitch: '+label)
  return band[match[1]]+offset[match[2]]
}
function slugFor(s) {
  const ascii=String(s.title).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')
  return ascii ? ascii+'-'+s.id : 'song-'+s.id
}
const grouped = new Map()
for(const verified of VERIFIED_RANGE_ALL) {
  const original = base.get(verified.artist+'|'+verified.title) ?? catalog.get(verified.artist+'|'+verified.title)
  if(!original) throw Error('Verified artist song missing: '+verified.artist+' / '+verified.title)
  const song = {...verified,id:original.id,lowMidi:midi(verified.lowLabel),highMidi:midi(verified.highLabel)}
  if(song.lowMidi>song.highMidi) throw Error('Range reversed '+verified.title)
  song.href='/songs/'+slugFor({...verified,id:original.id})+'/'
  if(!fs.existsSync(path.join(pub,song.href,'index.html'))) throw Error('No linked song page '+song.href)
  if(!grouped.has(song.artist)) grouped.set(song.artist,[])
  grouped.get(song.artist).push(song)
}
const css='*{box-sizing:border-box}body{font-family:system-ui,-apple-system,sans-serif;background:#f5f7fc;color:#1b2637;line-height:1.75;margin:0}main{max-width:1050px;margin:24px auto 60px;padding:0 16px}article{background:#fff;border-radius:20px;padding:clamp(17px,4vw,32px)}a{color:#204a91}h1{font-size:clamp(1.55rem,4.5vw,2.25rem);line-height:1.45;margin:12px 0}h2{font-size:1.3rem;margin-top:30px}.lead{font-size:1.05rem;color:#43546b}.cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.card{border:1px solid #dce5f1;border-radius:14px;padding:15px;background:#fafcff}.card strong{display:block}.meta{font-size:.85rem;color:#526177}table{width:100%;border-collapse:collapse;min-width:480px}th,td{padding:10px;border-bottom:1px solid #e9ecf2;text-align:left}th{background:#f3f6fb}.table-wrap{overflow-x:auto}.notice{background:#f3f6fb;border-radius:12px;padding:15px}.cta{display:inline-block;border-radius:12px;padding:12px 17px;background:#173b77;color:#fff;text-decoration:none;font-weight:700}.nav{display:flex;gap:12px;flex-wrap:wrap;margin:18px 0}.breadcrumb{font-size:.9rem;color:#57667a}@media(max-width:620px){.cards{grid-template-columns:1fr}main{padding:0 11px}th,td{padding:8px}}'
const hub='/artist-karaoke-guides/'
const records=[]
for(const config of list) {
  const all=[...(grouped.get(config.artist)??[])].sort((a,b)=>a.highMidi-b.highMidi||(a.highMidi-a.lowMidi)-(b.highMidi-b.lowMidi)||a.title.localeCompare(b.title,'ja'))
  if(all.length<8) throw Error('Guide needs >=8 verified tracks: '+config.artist+' => '+all.length)
  const picks=all.slice(0,12)
  const first=picks[0]
  const highest=all[all.length-1]
  const page='/artist-karaoke-guides/'+config.slug+'/'
  const url=SITE+page
  const title=config.artist+'の歌いやすい曲は？最高音が低い順に音域比較｜キミキー'
  const description=config.artist+'の音域確認済み'+all.length+'曲を比較。最高音が低い曲から12曲を紹介し、最低音も確認しながら自分の声に合う曲とカラオケキーを探せます。'
  const rows=picks.map((s,i)=>'<tr><td>'+(i+1)+'</td><td><a href="'+s.href+'">'+escapeHtml(s.title)+'</a></td><td>'+escapeHtml(s.lowLabel)+'</td><td><strong>'+escapeHtml(s.highLabel)+'</strong></td><td>'+Math.round(s.highMidi-s.lowMidi)+'半音</td></tr>').join('')
  const rec=picks.slice(0,3).map(s=>'<div class="card"><strong><a href="'+s.href+'">'+escapeHtml(s.title)+'</a></strong><div class="meta">最低音 '+escapeHtml(s.lowLabel)+' ／ 最高音 '+escapeHtml(s.highLabel)+'</div><p>最高音が比較的低い候補です。低音側も出せるか、曲の詳細と自分の快適音域を比べてください。</p></div>').join('')
  const structured=JSON.stringify({'@context':'https://schema.org','@graph':[{'@type':'CollectionPage','@id':url,url,name:title,inLanguage:'ja',description},{'@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'トップ',item:SITE+'/'},{'@type':'ListItem',position:2,name:'アーティスト別カラオケ曲ガイド',item:SITE+hub},{'@type':'ListItem',position:3,name:config.artist,item:url}]},{'@type':'ItemList',itemListElement:picks.map((s,i)=>({'@type':'ListItem',position:i+1,name:s.title,url:SITE+s.href}))}]}).replaceAll('<','\\u003c')
  const html=[
    '<!doctype html><html lang="ja"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">',
    '<title>'+escapeHtml(title)+'</title><meta name="description" content="'+escapeHtml(description)+'"><meta name="robots" content="index,follow"><link rel="canonical" href="'+url+'">',
    '<meta property="og:type" content="article"><meta property="og:title" content="'+escapeHtml(title)+'"><meta property="og:description" content="'+escapeHtml(description)+'"><meta property="og:url" content="'+url+'"><meta property="og:image" content="'+SITE+'/og-image.png">',
    '<script type="application/ld+json">'+structured+'</script><style>'+css+'</style></head><body><main>',
    '<nav class="breadcrumb"><a href="/">キミキー</a> › <a href="'+hub+'">アーティスト別ガイド</a> › '+escapeHtml(config.artist)+'</nav><article>',
    '<h1>'+escapeHtml(config.artist)+'の歌いやすい曲を音域から比較</h1>',
    '<p class="lead">「'+escapeHtml(config.artist)+'を歌いたいけど高すぎない曲は？」という人向けに、音域の出典がある'+all.length+'曲から、最高音が比較的低い12曲を並べました。</p>',
    '<p class="notice"><strong>選び方の注意</strong>：最高音が低ければ必ず歌いやすいとは限りません。最低音、高い音が続く時間、テンポ、地声・裏声の使い方も影響します。下記は音域の比較であり、歌いやすさの実測ランキングではありません。</p>',
    '<h2>まず候補にしたい3曲</h2><div class="cards">'+rec+'</div>',
    '<h2>最高音が低い順：'+escapeHtml(config.artist)+'の12曲</h2>',
    '<div class="table-wrap"><table><thead><tr><th>順</th><th>曲名</th><th>最低音</th><th>最高音</th><th>音域幅</th></tr></thead><tbody>'+rows+'</tbody></table></div>',
    '<h2>自分の声に合うかを確認する方法</h2><p>上の曲の中で最高音が最も低い候補は「<a href="'+first.href+'">'+escapeHtml(first.title)+'</a>」（最高音 '+escapeHtml(first.highLabel)+'）です。反対に、このアーティストの確認済み楽曲では「<a href="'+highest.href+'">'+escapeHtml(highest.title)+'</a>」が最高音 '+escapeHtml(highest.highLabel)+' です。音域が近い別の曲でも、歌唱の負担は異なります。</p>',
    '<p>まず<a href="/vocal-range-check/">声の最低音・最高音を測定</a>し、一瞬だけ出る限界音域ではなく、安定して歌える快適音域を基準に選びましょう。原キーで高すぎる場合は、キーを下げた時に最低音が低くなりすぎないかも確認してください。</p>',
    '<p><a class="cta" href="/?search='+encodeURIComponent(config.artist)+'">曲を検索してキーを診断する</a></p>',
    '<h2>よくある質問</h2><h3>この12曲が必ず歌いやすいですか？</h3><p>いいえ。最高音が低い順に整理した候補です。自分の声域や歌い方によって相性は変わります。</p>',
    '<h3>音域はどこで調べたものですか？</h3><p>出典URLを持つ曲別の音域登録データのみ使用しています。元資料は曲名から開ける詳細ページで確認できます。裏声やフェイクを最高音に含むかは出典ごとに異なります。</p>',
    '<div class="nav"><a href="'+hub+'">ほかのアーティストから選ぶ</a><a href="/artist-range-guide/">全アーティスト音域一覧</a><a href="/highest-note-songs/">最高音別で探す</a></div>',
    '</article></main></body></html>'
  ].join('')
  const folder=path.join(pub,page)
  fs.mkdirSync(folder,{recursive:true})
  fs.writeFileSync(path.join(folder,'index.html'),html,'utf8')
  records.push({artist:config.artist,slug:config.slug,path:page,verifiedCount:all.length,songs:picks.map(s=>({title:s.title,href:s.href,highLabel:s.highLabel,lowLabel:s.lowLabel}))})
}
const cards=records.map(r=>'<a class="card" href="'+r.path+'"><strong>'+escapeHtml(r.artist)+'</strong><span class="meta">出典付き'+r.verifiedCount+'曲を比較・最高音が低い順で選ぶ</span></a>').join('')
const indexTitle='人気アーティストの歌いやすい曲・音域比較｜キミキー'
const indexDescription='Mrs. GREEN APPLE、back number、髭男、YOASOBIなど人気10アーティストの曲を、確認済み最低音・最高音で比較。高音が苦手な人の選曲候補を探せます。'
const indexHtml='<!doctype html><html lang="ja"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escapeHtml(indexTitle)+'</title><meta name="description" content="'+escapeHtml(indexDescription)+'"><meta name="robots" content="index,follow"><link rel="canonical" href="'+SITE+hub+'"><meta property="og:title" content="'+escapeHtml(indexTitle)+'"><style>'+css+'</style></head><body><main><p class="breadcrumb"><a href="/">🎤 キミキー</a> › アーティスト別ガイド</p><article><h1>人気アーティストの歌いやすい曲を音域で探す</h1><p class="lead">アーティストを選ぶと、出典がある曲を最高音が低い順で比較できます。低い曲でも最低音が出るか確認しながら選びましょう。</p><div class="cards">'+cards+'</div><p class="notice">曲の最低音・最高音は音源や地声・裏声の集計基準で差が出る場合があります。「歌いやすい」は音域だけでは決まらないため、実際に歌って調整してください。</p><div class="nav"><a href="/vocal-range-check/">音域を測る</a><a href="/artist-range-guide/">アーティスト音域一覧</a><a href="/song-range-index/">曲別音域一覧</a></div></article></main></body></html>'
const hubFolder=path.join(pub,hub)
fs.mkdirSync(hubFolder,{recursive:true})
fs.writeFileSync(path.join(hubFolder,'index.html'),indexHtml,'utf8')
fs.writeFileSync(path.join(hubFolder,'manifest.json'),JSON.stringify({generatedFrom:'verified-range-registry',pages:records},null,2)+'\n')
const sitemapPath=path.join(pub,'sitemap.xml')
let sitemap=fs.readFileSync(sitemapPath,'utf8')
for(const url of [SITE+hub,...records.map(r=>SITE+r.path)]) {
  if(!sitemap.includes('<loc>'+url+'</loc>')) sitemap=sitemap.replace('</urlset>','<url><loc>'+url+'</loc><changefreq>monthly</changefreq></url>\n</urlset>')
}
fs.writeFileSync(sitemapPath,sitemap,'utf8')
console.log('Artist karaoke intent guides generated: '+records.length+' artists, '+records.reduce((n,r)=>n+r.songs.length,0)+' sourced links')
