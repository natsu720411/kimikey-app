import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
const pub=path.join(root,'public')
const read=route=>fs.readFileSync(path.join(pub,route,'index.html'),'utf8')
const write=(route,html)=>fs.writeFileSync(path.join(pub,route,'index.html'),html,'utf8')
const routes=['artists/man-with-a-mission-milet-4o8282','guides/narrow-range-songs','vocal-range-table','hia-frequency']
const changes=[]
let artist=read(routes[0])
for(const marker of ['gsc-kizuna-song-route','gsc-intent-clarity-202611']){
 const rx=new RegExp('<!--\\s*'+marker+'\\s*-->[\\s\\S]*?<\\/section>\\s*','i')
 if(!rx.test(artist))throw Error('Previously added Kizuna block missing: '+marker)
 artist=artist.replace(rx,'')
}
if(!artist.includes('href="/songs/song-158/"'))throw Error('Kizuna page link missing')
const prioritySong=[
 '<!-- kimikey-priority-song-202612 -->',
 '<section class="kimikey-priority-song" aria-label="絆ノ奇跡の音域へ" style="background:#f2f6ff;padding:16px;border-radius:14px;margin:16px 0 22px">',
 '  <h2 style="margin:0 0 8px">「絆ノ奇跡（絆の奇跡）」の最低音・最高音</h2>',
 '  <p>MAN WITH A MISSION × milet「絆ノ奇跡」の最低音は<strong>mid1F（F3）</strong>、最高音は<strong>hiC（C5）</strong>。曲別ページで参照元やおすすめキーを確認できます。</p>',
 '  <p style="margin:10px 0 0"><a href="/songs/song-158/" style="display:inline-block;background:#244b83;color:white;border-radius:9px;padding:10px 14px;text-decoration:none;font-weight:700">絆ノ奇跡の音域・曲別ページを見る</a></p>',
 '</section>'].join('\n')
artist=artist.replace(/(<h1>[\s\S]*?<\/h1>)/i,'$1\n'+prioritySong)
if(!artist.includes('kimikey-priority-song-202612'))throw Error('Cannot add priority CTA')
write(routes[0],artist)
changes.push({page:routes[0],change:'Deduplicate repeated answers and promote the song page'})
let narrow=read(routes[1])
const block=/<div class="songs">([\s\S]*?)<\/div>/i
const original=narrow.match(block)
if(!original)throw Error('Narrow song list missing')
const noteToMidi=note=>{
 const m=String(note).match(/^([A-G])(#?)([0-8])$/)
 if(!m)return NaN
 return 12*(Number(m[3])+1)+({C:0,D:2,E:4,F:5,G:7,A:9,B:11}[m[1]])+(m[2]?1:0)
}
let count=0
const enriched=original[1].replace(/<a\b(?=[^>]*\bclass="song")[^>]*>[\s\S]*?<\/a>/gi,tag=>{
 const text=tag.replace(/<[^>]+>/g,' ').replace(/&#039;/g,"'").replace(/\s+/g,' ')
 const bounds=text.match(/\b([A-G]#?[0-8])\s*〜\s*([A-G]#?[0-8])\b/)
 const size=text.match(/約\s*(\d+)\s*半音/)
 if(!bounds||!size)throw Error('Narrow-range note metadata missing: '+text.slice(0,80))
 const low=noteToMidi(bounds[1]),high=noteToMidi(bounds[2]),width=Number(size[1])
 if(!Number.isFinite(low)||!Number.isFinite(high)||low>high||Math.abs(high-low-width)>1)throw Error('Invalid narrow interval: '+text.slice(0,90))
 count++
 return tag.replace(/<a\b/i,'<a data-low-midi="'+low+'" data-high-midi="'+high+'" data-width-semitones="'+width+'"')
})
if(count<50)throw Error('Expected at least 50 sourced narrow songs, found '+count)
narrow=narrow.replace(block,'<div class="songs" id="narrowSongList">'+enriched+'</div>')
const noteOptions=Array.from({length:51},(_,i)=>48+i).map(n=>{
 const pitch=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'][n%12]+(Math.floor(n/12)-1)
 return '<option value="'+n+'">'+pitch+'</option>'
}).join('')
const panel=[
 '<!-- kimikey-narrow-filter-202612 -->',
 '<section id="narrowFilters" aria-labelledby="narrowFiltersHeading">',
 ' <h2 id="narrowFiltersHeading">自分の音域に合う曲を絞り込む</h2>',
 ' <p>出せる最低音・最高音を指定すると、その範囲に収まる曲だけ表示します。音域が狭くても必ず歌いやすいとは限りません。</p>',
 ' <div class="narrow-form">',
 ' <label>曲名・アーティスト<input id="narrowQuery" type="search" placeholder="曲名やアーティスト名" autocomplete="off"></label>',
 ' <label>出せる最低音<select id="narrowLow"><option value="">指定なし</option>'+noteOptions+'</select></label>',
 ' <label>出せる最高音<select id="narrowHigh"><option value="">指定なし</option>'+noteOptions+'</select></label>',
 ' <label>曲の音域幅<select id="narrowWidth"><option value="">15半音以内（すべて）</option><option value="8">8半音以内</option><option value="10">10半音以内</option><option value="12">12半音以内</option><option value="14">14半音以内</option></select></label>',
 ' </div><div class="narrow-summary"><p id="narrowResultCount" role="status" aria-live="polite">全'+count+'曲を表示中</p><button type="button" id="narrowReset">条件をリセット</button></div>',
 '</section>'
].join('\n')
narrow=narrow.replace('<div class="songs" id="narrowSongList">',panel+'\n<div class="songs" id="narrowSongList">')
const css=[
 '<style>',
 '#narrowFilters{border:1px solid #d7dff0;background:#f7faff;padding:18px;margin:20px 0;border-radius:14px}',
 '#narrowFilters h2{font-size:1.12rem;margin:0 0 8px}#narrowFilters p{margin:6px 0 14px;line-height:1.6}',
 '.narrow-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}',
 '.narrow-form label{display:grid;gap:5px;font-size:.88rem;font-weight:600}',
 '.narrow-form input,.narrow-form select{width:100%;min-height:44px;border:1px solid #b8c7e2;border-radius:8px;padding:9px;background:#fff;color:#26324a;font:inherit}',
 '.narrow-summary{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-top:12px}',
 '#narrowReset{border:1px solid #b8c7e2;border-radius:8px;padding:9px 12px;min-height:44px;background:#fff;color:#274e85;font-weight:650;cursor:pointer}',
 '#narrowSongList a[hidden]{display:none!important}',
 '@media(max-width:620px){.narrow-form{grid-template-columns:1fr}#narrowFilters{padding:14px}}',
 '</style><script defer src="/assets/narrow-range-filter.js"></script>'
].join('\n')
if(!narrow.includes('</head>'))throw Error('Narrow page head missing')
narrow=narrow.replace('</head>',css+'\n</head>')
write(routes[1],narrow)
changes.push({page:routes[1],change:'Search and filter '+count+' sourced songs by user low/high notes and range width'})
const companions=[
 {route:routes[2],body:'<strong>音域表記の早見表：</strong> low・mid1・mid2・hiの音名と周波数を一覧で比較できます。<a href="/hia-frequency/">hiA＝440Hzの詳しい説明・A音の比較</a>はこちら。'},
 {route:routes[3],body:'<strong>hiAの解説ページ：</strong> hiA（A4）は440Hz。別の音名や周波数も調べるなら<a href="/vocal-range-table/">lowA〜hihiまでの音域表・周波数一覧</a>をご覧ください。'}
]
for(const {route,body} of companions){
 let html=read(route)
 html=html.replace(/(<h1\b[^>]*>[\s\S]*?<\/h1>)/i,'$1\n<!-- kimikey-topic-navigation-202612 -->\n<aside class="kimikey-topic-navigation" style="border:1px solid #dce5f2;border-radius:10px;background:#f5f8fc;padding:13px;margin:14px 0 20px" aria-label="関連する音域ガイド">'+body+'</aside>')
 if(!html.includes('kimikey-topic-navigation-202612'))throw Error('Topic navigation missing '+route)
 write(route,html)
 changes.push({page:route,change:'Clarify each page role and link to companion; keep current title/canonical'})
}
const asset=path.join(pub,'assets','narrow-range-filter.js')
fs.mkdirSync(path.dirname(asset),{recursive:true})
const js=[
 "(() => {",
 "  'use strict'",
 "  const container=document.getElementById('narrowSongList')",
 "  const form=document.getElementById('narrowFilters')",
 "  if(!container||!form)return",
 "  const songs=Array.from(container.querySelectorAll('a.song[data-low-midi][data-high-midi]'))",
 "  const query=document.getElementById('narrowQuery')",
 "  const low=document.getElementById('narrowLow')",
 "  const high=document.getElementById('narrowHigh')",
 "  const width=document.getElementById('narrowWidth')",
 "  const counter=document.getElementById('narrowResultCount')",
 "  function refresh(){",
 "    const search=(query.value||'').normalize('NFKC').toLocaleLowerCase('ja').replace(/\\s+/g,'')",
 "    const floor=low.value===''?null:Number(low.value)",
 "    const ceiling=high.value===''?null:Number(high.value)",
 "    const maxWidth=width.value===''?15:Number(width.value)",
 "    let visible=0",
 "    for(const song of songs){",
 "      const from=Number(song.dataset.lowMidi),to=Number(song.dataset.highMidi),span=Number(song.dataset.widthSemitones)",
 "      const text=(song.textContent||'').normalize('NFKC').toLocaleLowerCase('ja').replace(/\\s+/g,'')",
 "      const match=(floor===null||from>=floor)&&(ceiling===null||to<=ceiling)&&span<=maxWidth&&text.includes(search)",
 "      song.hidden=!match",
 "      if(match)visible++",
 "    }",
 "    counter.textContent=visible===0?'該当曲はありません。条件を広げてください。':visible+'曲を表示中（全'+songs.length+'曲）'",
 "  }",
 "  for(const node of [query,low,high,width])node.addEventListener(node===query?'input':'change',refresh)",
 "  document.getElementById('narrowReset')?.addEventListener('click',()=>{",
 "    query.value='';low.value='';high.value='';width.value='';refresh();query.focus()",
 "  })",
 "  refresh()",
 "})()"
].join('\n')
fs.writeFileSync(asset,js+'\n','utf8')
fs.mkdirSync(path.join(root,'reports'),{recursive:true})
fs.writeFileSync(path.join(root,'reports','discovery-upgrades.json'),JSON.stringify({pages:changes,filterSongs:count},null,2)+'\n')
console.log('Discovery upgrades: '+changes.length+' targeted pages, '+count+' filterable songs')
