import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
const pub=path.join(root,'public')
const marker='<!-- intent-navigation-20261209 -->'
const baseStyle='margin:18px 0;padding:15px 17px;border:1px solid #cbdbee;border-radius:13px;background:#f3f8ff;line-height:1.75'
const link=(href,label,kind)=>'<a data-intent-cta="'+kind+'" href="'+href+'" style="display:inline-flex;align-items:center;padding:10px 12px;min-height:44px;border:1px solid #bad1ed;border-radius:9px;background:white;color:#215184;font-size:.92rem;font-weight:750;text-decoration:none">'+label+'</a>'
const rows=[
 {route:'songs/happy-birthday-41',group:'birthday',
  text:'<strong>back number「HAPPY BIRTHDAY」の音域：最低音 lowG# ／ 最高音 hiB</strong><p style="margin:5px 0 9px">この曲は誕生日の定番曲「Happy Birthday to You」とは別の曲です。原キーで歌う前に、自分の音域と比較できます。</p>',
  links:[['/?song=41','この曲のキーを診断','key_check'],['/vocal-range-check/','声を測って比較','range_measure']]},
 {route:'artists/man-with-a-mission-milet-4o8282',group:'kizuna',
  text:'<strong>「絆の奇跡 音域」でお探しの方へ</strong><p style="margin:5px 0 9px">正式な曲名は MAN WITH A MISSION × milet「絆ノ奇跡」です。アーティスト一覧ではなく、曲別ページで最低音と最高音を確認できます。</p>',
  links:[['/songs/song-158/','「絆ノ奇跡」の曲別音域','song_detail'],['/vocal-range-check/','自分の声域を調べる','range_measure']]},
 {route:'vocal-range-table',group:'range_table',
  text:'<strong>音域の表記を知りたい方へ</strong><p style="margin:5px 0 9px">hiAは440Hzです。lowA・mid1A・mid2A・hiAの違いが分かったら、実際の声域を測って曲と比べることもできます。</p>',
  links:[['/hia-frequency/','hiA＝440Hzの周波数表','frequency'],['/vocal-range-check/','自分の声域を測定','range_measure']]},
 {route:'guides/narrow-range-songs',group:'narrow_range',
  text:'<strong>音域が狭い曲を探すときのポイント</strong><p style="margin:5px 0 9px">曲の音域幅が狭くても、最高音と最低音が自分の快適な声域から外れている場合は歌いにくいことがあります。比較して選ぶのが近道です。</p>',
  links:[['/artist-karaoke-guides/','アーティスト別に比較','artist_comparison'],['/vocal-range-check/','声域を測って絞る','range_measure']]},
 {route:'guides/high-note-songs',group:'high_note',
  text:'<strong>最高音が高い曲に挑戦したい方へ</strong><p style="margin:5px 0 9px">一瞬出せる最高音と、歌の中で安定して出せる音は異なります。原キーにこだわらず、自分の快適音域に合わせてキーを選びましょう。</p>',
  links:[['/vocal-range-check/','快適音域を測定','range_measure'],['/song-range-index/','曲の音域一覧を見る','song_list']]},
]
let enhanced=0
for(const row of rows){
 const filename=path.join(pub,row.route,'index.html')
 if(!fs.existsSync(filename))throw Error('Measured GSC target page unavailable: '+row.route)
 let html=fs.readFileSync(filename,'utf8')
 if(html.includes(marker))continue
 if(!/<h1(?:\s[^>]*)?>[\s\S]*?<\/h1>/i.test(html))throw Error('Missing H1 '+row.route)
 for(const [href] of row.links){
  if(href.startsWith('/?'))continue
  if(!fs.existsSync(path.join(pub,href.slice(1),'index.html')))throw Error('Missing destination '+href)
 }
 const nav=row.links.map(([href,label,kind])=>link(href,label,kind)).join(' ')
 const block=marker+'<aside data-intent-group="'+row.group+'" aria-label="目的別のおすすめ" style="'+baseStyle+'">'+row.text+
  '<nav style="display:flex;flex-wrap:wrap;gap:9px">'+nav+'</nav></aside>'
 html=html.replace(/(<\/h1>)/i,'$1\n'+block)
 const script='<script defer src="/assets/intent-cta-tracking.js"></script>'
 if(!html.includes('intent-cta-tracking.js'))html=html.replace('</body>',script+'</body>')
 fs.writeFileSync(filename,html,'utf8')
 enhanced++
}
console.log('GSC intent navigation enriched: '+enhanced+' pages (titles and canonicals untouched)')
