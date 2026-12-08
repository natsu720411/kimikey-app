import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {SONGS} from '../src/songs-ui.js'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
const pub=path.join(root,'public')
const key=s=>s.artist+'\u0000'+s.title
const byKey=new Map(SONGS.map(s=>[key(s),s]))
const byId=new Map(SONGS.map(s=>[String(s.id),s]))
const wanted=new Set()
const ranked=JSON.parse(fs.readFileSync(path.join(pub,'popular-songs.json'),'utf8'))
for(const s of ranked.songs??[]) wanted.add(key(s))
const manifestPath=path.join(pub,'artist-karaoke-guides','manifest.json')
const artists=new Map()
if(fs.existsSync(manifestPath)){
 const manifest=JSON.parse(fs.readFileSync(manifestPath,'utf8'))
 for(const group of manifest.pages??[]){
  artists.set(group.artist,group.path)
  for(const s of group.songs??[])wanted.add(group.artist+'\u0000'+s.title)
 }
}
const knownPaths=['/songs/happy-birthday-41/','/songs/song-446/','/songs/song-306/']
for(const url of knownPaths){
 const m=url.match(/(?:song-|-)(\d+)\/$/)
 const s=m&&byId.get(m[1])
 if(s)wanted.add(key(s))
}
const escape=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
function href(song){
 const ascii=String(song.title).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')
 return '/songs/'+(ascii ? ascii+'-'+song.id : 'song-'+song.id)+'/'
}
let changed=0,missing=0
for(const identity of wanted){
 const song=byKey.get(identity)
 if(!song||song.rangeVerified!==true||!Number.isFinite(song.minMidi)||!Number.isFinite(song.maxMidi)||!/^https:\/\//.test(song.rangeSource??''))continue
 const page=path.join(pub,href(song).slice(1),'index.html')
 if(!fs.existsSync(page)){missing++;continue}
 let html=fs.readFileSync(page,'utf8')
 const marker='<!-- kimikey-song-guide-20261208 -->'
 if(html.includes(marker))continue
 const title=escape(song.title),artist=escape(song.artist)
 const artistGuide=artists.get(song.artist)
 const links='<a href="/?song='+encodeURIComponent(song.id)+'">この曲のおすすめキーを調べる</a> ・ <a href="/vocal-range-check/">声域を測定する</a> ・ <a href="/vocal-range-table/">音域表を見る</a>'
 const related=artistGuide?'<p><a href="'+artistGuide+'">'+artist+'のほかの歌いやすい曲を最高音で比較する</a></p>':''
 const block=marker+'<section class="song-guide-facts" aria-labelledby="songGuideHeading" style="margin:22px 0;padding:18px;background:#f2f7fd;border:1px solid #dbe6f4;border-radius:15px;text-align:left">'+
  '<h2 id="songGuideHeading" style="font-size:1.2rem;line-height:1.5">'+title+'の音域とカラオケキーの決め方</h2>'+
  '<p>'+artist+'「'+title+'」の参照音域は<strong>最低音 '+escape(song.lowLabel)+'〜最高音 '+escape(song.highLabel)+'</strong>です。幅は約'+(song.maxMidi-song.minMidi)+'半音。出典によって裏声やフェイクの扱いは異なります。</p>'+
  '<p>自分の<strong>快適最高音</strong>が曲より低い場合、キーを下げる選択肢があります。ただし最低音も下がるため、上下両方が出せるか確認してください。</p>'+
  '<h3 style="font-size:1rem">よくある質問</h3><p><strong>何キー下げると歌いやすい？</strong> あなたの快適音域によって変わります。マイクで測定し、上記の最低音・最高音と比較して目安を調べましょう。</p>'+
  '<p><strong>音域が収まれば必ず歌える？</strong> 高い音が続く時間や息継ぎ、テンポも影響するため、音域だけでは断定できません。</p>'+
  '<p>'+links+'</p>'+related+
  '<p style="font-size:.85rem">参考：<a href="'+escape(song.rangeSource)+'" target="_blank" rel="nofollow noopener noreferrer">曲別音域の出典</a></p></section>'
 if(html.includes('</article>'))html=html.replace('</article>',block+'</article>')
 else if(html.includes('</main>'))html=html.replace('</main>',block+'</main>')
 else {missing++;continue}
 fs.writeFileSync(page,html,'utf8')
 changed++
}
console.log('Enriched sourced song detail pages: '+changed+', missing/skipped pages: '+missing)
