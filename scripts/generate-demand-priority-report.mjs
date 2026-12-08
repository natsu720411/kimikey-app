import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {SONGS} from '../src/songs-ui.js'
import {VERIFIED_CHART_CATALOG_20261208 as picks} from '../src/songs-chart-picks-20261208.js'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
const reports=path.join(root,'reports')
fs.mkdirSync(reports,{recursive:true})
const file=path.join(root,'data','gsc-baseline-20261124.csv')
// A historical GSC snapshot: do not label it as real-time user demand.
const records=fs.readFileSync(file,'utf8').trim().split(/\r?\n/).slice(1)
  .map(line=>{const [query,clicks,impressions,position,page]=line.split(',');return{query,clicks:Number(clicks)||0,impressions:Number(impressions)||0,position:Number(position)||null,page}})
  .filter(row=>row.query&&row.impressions>0)
const paths=new Map()
for(const row of records){const p=paths.get(row.page)||{page:row.page,impressions:0,clicks:0,queries:[]};p.impressions+=row.impressions;p.clicks+=row.clicks;p.queries.push(row.query);paths.set(row.page,p)}
const output=[...paths.values()].sort((a,b)=>b.impressions-a.impressions)
const verified=new Set(SONGS.filter(song=>song.rangeVerified&&Number.isFinite(song.minMidi)&&Number.isFinite(song.maxMidi)).map(s=>s.artist+'\u0000'+s.title))
const missing=picks.filter(p=>!verified.has(p.artist+'\u0000'+p.title)).sort((a,b)=>a.chartRank-b.chartRank)
const md=[
'# キミキー 検索需要・音域追加の優先順',
'',
'> Search Console の保存済みデータ（2026年11月24日時点）と Billboard JAPAN Hot 100（2026年12月2日公開）を区別して集計。現在のGoogle検索データを取得したものではありません。',
'',
'## 過去のSearch Console表示回数から強化する既存ページ',
'',
'| 順位 | 対象ページ | 検索表示回数 | クリック | 関連検索語 |',
'|---:|---|---:|---:|---|',
...output.map((r,i)=>'| '+(i+1)+' | '+r.page+' | '+r.impressions+' | '+r.clicks+' | '+r.queries.join(' / ')+' |'),
'',
'## 公式チャートで人気だが音域未確認の追加候補',
'',
'| アーティスト | 曲名 | 2026/12/02公開の順位 | 優先作業 |',
'|---|---|---:|---|',
...missing.map(s=>'| '+s.artist+' | '+s.title+' | '+s.chartRank+'位 | 曲単位の最低音・最高音の出典確認 |'),
'',
'**注意:** チャート順位を検索表示回数の代用にはしません。音域未確認曲に推測値を登録しないこと。',
'',
'## 優先作業',
'',
'1. GSCの表示回数が多い既存ページの質問・内部リンク・タイトルを監査',
'2. 公式チャートで需要が確認できる曲を「検索のみ対応」で先に登録',
'3. 曲単位の公開音域出典が見つかった曲のみ音域を登録',
'4. Search Consoleの最新CSVが取得できた場合は、このレポートの基準日を明示して差し替える',
'',
]
fs.writeFileSync(path.join(reports,'search-demand-priorities.md'),md.join('\n'),'utf8')
console.log('Search demand priority snapshot generated: '+output.length+' GSC page groups, '+missing.length+' chart-only candidates; source 2026-11-24')
