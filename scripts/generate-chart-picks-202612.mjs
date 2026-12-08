import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { SONGS } from '../src/songs-ui.js'
import { VERIFIED_CHART_CATALOG_20261208 as picks } from '../src/songs-chart-picks-20261208.js'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
const pub=path.join(root,'public')
const SITE='https://kimikey-app.vercel.app'
const escape=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const map=new Map(SONGS.map(s=>[s.artist+'\u0000'+s.title,s]))
const rows=[]
for(const pick of picks){
 const song=map.get(pick.artist+'\u0000'+pick.title)
 if(!song)throw Error('Chart pick missing from search catalog: '+pick.artist+' '+pick.title)
 if(!pick.chartDate||!/^https:\/\//.test(pick.chartSource)||pick.rangeVerified!==false)throw Error('Unsafe chart data')
 const href='/?search='+encodeURIComponent(pick.artist+' '+pick.title)
 rows.push('<a class="song" href="'+href+'"><span class="rank">'+pick.chartRank+'位</span><span><strong>'+escape(pick.title)+'</strong><small>'+escape(pick.artist)+' ・ 音域未確認（検索のみ対応）</small></span><span aria-hidden="true">›</span></a>')
}
const slug='chart-picks-202612'
const url=SITE+'/'+slug+'/'
const title='2026年12月の注目曲6選｜カラオケ曲検索・音域確認｜キミキー'
const description='12月2日公開のBillboard JAPAN Hot 100掲載曲から、キミキーに新たに加えた6曲を紹介。音域未確認曲は検索のみ対応し、数値を推測で表示しません。'
const html='<!doctype html><html lang="ja"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escape(title)+'</title><meta name="description" content="'+escape(description)+'"><meta name="robots" content="index,follow"><link rel="canonical" href="'+url+'"><meta property="og:title" content="'+escape(title)+'"><style>*{box-sizing:border-box}body{font-family:system-ui,sans-serif;color:#24344c;background:#f5f8fd;line-height:1.8;margin:0}.wrap{max-width:760px;margin:25px auto;padding:0 14px}.panel{background:#fff;border-radius:17px;padding:clamp(17px,4vw,32px)}h1{font-size:clamp(25px,5vw,35px);line-height:1.45}.song{display:flex;align-items:center;gap:13px;padding:13px 9px;border-bottom:1px solid #e9eefa;text-decoration:none;color:#213c64}.rank{min-width:44px;font-weight:800;color:#285b99}.song strong{display:block}.song small{display:block;color:#596c84;font-size:12px}.note{padding:14px;background:#eef4fc;border-radius:11px;font-size:13px}a{color:#245992}@media(max-width:540px){.song{gap:8px}}</style></head><body><main class="wrap"><article class="panel"><p><a href="/">🎤 キミキー</a> › 注目曲</p><h1>2026年12月の注目曲6選</h1><p>12月2日公開の<a href="https://www.billboard-japan.com/charts/detail?a=hot100" target="_blank" rel="noopener noreferrer">Billboard JAPAN Hot 100</a>掲載曲のうち、これまで検索カタログに無かった6曲を追加しました。</p><p class="note">このページは公式の人気チャートを参考にしていますが、チャートは音域の出典ではありません。最低音・最高音の根拠が未確認の曲は、キミキーの検索対象のみです。</p><section aria-label="追加した6曲">'+rows.join('\n')+'</section><p><a href="/trending-songs-202612/">2026年12月の他の人気曲</a> ・ <a href="/popular/">カラオケランキング</a> ・ <a href="/">声を測る</a></p></article></main></body></html>'
const dir=path.join(pub,slug)
fs.mkdirSync(dir,{recursive:true})
fs.writeFileSync(path.join(dir,'index.html'),html,'utf8')
const p=path.join(pub,'sitemap.xml')
let sitemap=fs.readFileSync(p,'utf8')
if(!sitemap.includes('<loc>'+url+'</loc>'))sitemap=sitemap.replace('</urlset>','<url><loc>'+url+'</loc><changefreq>monthly</changefreq></url>\n</urlset>')
fs.writeFileSync(p,sitemap,'utf8')
console.log('Official chart discovery page added: '+picks.length+' search-only songs')
