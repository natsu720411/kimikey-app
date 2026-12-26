import {SONGS} from '../src/songs-ui.js'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pub = path.join(root,'public')
const data = JSON.parse(fs.readFileSync(path.join(pub,'popular-songs.json'),'utf8'))
const pagePath = path.join(pub,'popular','index.html')
const escape = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
if (!Array.isArray(data.songs) || data.songs.length === 0)
  throw new Error('Ranking JSON missing songs')
const songs=data.songs.filter(s=>s.title && s.artist && /^\/songs\/[a-z0-9-]+\/$/.test(s.songUrl))
if (songs.length !== data.songs.length) throw new Error('Ranking has invalid song links')
// Only send visitors to generated pages; unknown ranges open the working search screen.
const rankingHref = song =>
  fs.existsSync(path.join(pub,song.songUrl.slice(1),'index.html'))
    ? song.songUrl
    : '/?search='+encodeURIComponent(song.title)
const verifiedLinks = songs.filter(song=>rankingHref(song)===song.songUrl).map(song=>song.songUrl)
const ageDays=(Date.now()-Date.parse(data.updatedAt))/(24*60*60*1000)
const isReferenceOnly=data.isFallback===true || !Number.isFinite(ageDays) || ageDays>14
const date = Number.isFinite(ageDays)
  ? new Date(data.updatedAt).toLocaleDateString('ja-JP', {timeZone:'Asia/Tokyo'}) : '不明'
const updatedLabel = isReferenceOnly
  ? '人気曲の参考リスト（最新ランキングの取得を確認できていません・更新 '+date+'）'
  : 'DAM・JOYSOUNDの公開ランキング（'+date+' 更新）'
const rows=songs.map((s,i)=>{
  const rank=[s.damRank?'DAM '+s.damRank+'位':'',s.joysoundRank?'JOYSOUND '+s.joysoundRank+'位':''].filter(Boolean).join(' / ')
  return '        <a class="song" href="'+escape(rankingHref(s))+'"><span class="rank">'+(i+1)+
    '</span><span class="song-main"><strong>'+escape(s.title)+'</strong><small>'+
    escape(s.artist)+(rank?' ・ '+escape(rank):'')+
    '</small></span><span class="arrow">›</span></a>'
}).join('\n')
const structured = JSON.stringify({
  '@context':'https://schema.org','@type':'ItemList','name':'今人気のカラオケ曲の音域一覧',
  itemListElement:songs.map((s,i)=>({'@type':'ListItem',position:i+1,name:s.title+' - '+s.artist,url:'https://kimikey-app.vercel.app'+rankingHref(s)}))
},null,2).replaceAll('<','\\u003c')
let html=fs.readFileSync(pagePath,'utf8')
const jsonMatch=/<script type="application\/ld\+json">[\s\S]*?<\/script>/
if(!jsonMatch.test(html))throw new Error('popular page JSON-LD block missing')
html=html.replace(jsonMatch,'<script type="application/ld+json">\n'+structured+'\n  </script>')
html=html.replace(/<section id="recent-range-picks"[\s\S]*?<\/section>/g,'')
const begin='<div id="popularList" class="songs">'
const end='\n      </div>\n      <div class="cta-grid">'
if(!html.includes(begin)||!html.includes(end))throw new Error('popular list block missing')
const beginIndex=html.indexOf(begin)+begin.length
const endIndex=html.indexOf(end,beginIndex)
if(endIndex<0)throw new Error('popular list end missing')
html=html.slice(0,beginIndex)+'\n'+rows+html.slice(endIndex)
const updated=/<p id="updated" class="updated">[^<]*<\/p>/
if(!updated.test(html))throw new Error('popular updated label missing')
html=html.replace(updated,'<p id="updated" class="updated">'+escape(updatedLabel)+'</p>')
// Updates on first paint, but also refresh if the ranking JSON changes while open.
html=html.replace("if (!response.ok) return","if (!response.ok) throw new Error('Ranking fetch failed')")
  .replace("if (!Array.isArray(data.songs) || !data.songs.length) return","if (!Array.isArray(data.songs) || !data.songs.length) throw new Error('Ranking JSON invalid')")
  .replace("if (!data.songs.every(song => song.songUrl)) return","if (!data.songs.every(song => song.songUrl)) throw new Error('Ranking URLs missing')")
  .replace('link.href = song.songUrl', 'link.href = '+JSON.stringify(verifiedLinks)+'.includes(song.songUrl) ? song.songUrl : "/?search=" + encodeURIComponent(song.title)')
  .replace("document.querySelector('#updated').textContent = new Date(data.updatedAt).toLocaleDateString('ja-JP') + ' 更新'",
    "const days = (Date.now() - Date.parse(data.updatedAt)) / 86400000; document.querySelector('#updated').textContent = (data.isFallback === true || !Number.isFinite(days) || days > 14) ? '人気曲の参考リスト（最新ランキング取得未確認）' : 'DAM・JOYSOUNDの公開ランキング（' + new Date(data.updatedAt).toLocaleDateString('ja-JP') + ' 更新）'")
// Rebuild with the same snapshot as the ranking. Never treat unknown release years as new.
const catalog=SONGS.filter(s=>s.rangeVerified===true)
const rank=new Map(songs.map((s,i)=>[s.artist+'\0'+s.title,i+1]))
const position=s=>rank.get(s.artist+'\0'+s.title)??Infinity
const year=new Date().getUTCFullYear()
const recent=catalog.filter(s=>Number.isInteger(s.year)&&s.year>=year-1&&s.year<=year)
 .sort((a,b)=>b.year-a.year||position(a)-position(b)||a.title.localeCompare(b.title,'ja'))
const checked=catalog.filter(s=>s.reviewDate).sort((a,b)=>b.reviewDate.localeCompare(a.reviewDate))
const picks=(list,byDate)=>list.map(s=>'<li><a href="/?song='+encodeURIComponent(s.id)+'">'+escape(s.artist)+'「'+escape(s.title)+'」</a> '+escape(s.lowLabel)+'〜'+escape(s.highLabel)+' ・ '+(byDate?'出典確認 '+escape(s.reviewDate):s.year+'年')+'</li>').join('')
const discover='<section id="recent-range-picks" style="line-height:1.9;overflow-wrap:anywhere">'+
 (recent.length?'<h2>最近の曲から選ぶ</h2><p>発売年が登録された音域確認済みの曲です。同じ年ではランキング掲載曲を先に表示します。</p><ol>'+picks(recent.slice(0,12),false)+'</ol>':'')+
 '<details><summary>最近音域を確認した曲</summary><ul>'+picks(checked.slice(0,30),true)+'</ul></details><a href="/#familiar">歌えた曲からおすすめを探す</a></section>'
html=html.replace('<div class="cta-grid">',discover+'<div class="cta-grid">')
fs.writeFileSync(pagePath,html,'utf8')
console.log('Popular ranking static page synced: '+songs.length+' songs, referenceOnly='+isReferenceOnly)
