import fs from 'node:fs'
import path from 'node:path'
const root=process.cwd()
const p=route=>fs.readFileSync(path.join(root,'public',route,'index.html'),'utf8')
const artist=p('artists/man-with-a-mission-milet-4o8282')
if(!artist.includes('kimikey-priority-song-202612')||(artist.match(/絆ノ奇跡の音域・曲別ページを見る/g)||[]).length!==1)throw Error('Kizuna CTA missing or duplicated')
if(artist.includes('gsc-kizuna-song-route')||artist.includes('gsc-intent-clarity-202611'))throw Error('Repeated Kizuna sections persist')
const narrow=p('guides/narrow-range-songs')
const songs=[...narrow.matchAll(/<a\b[^>]*data-low-midi="\d+"[^>]*data-high-midi="\d+"[^>]*data-width-semitones="\d+"/gi)]
if(songs.length<50)throw Error('Narrow filters missing data: '+songs.length)
if(!narrow.includes('id="narrowResultCount"')||!narrow.includes('assets/narrow-range-filter.js'))throw Error('Narrow filter UI missing')
for(const route of ['vocal-range-table','hia-frequency']){
 if(!p(route).includes('kimikey-topic-navigation-202612'))throw Error('Topic link missing: '+route)
}
const script=fs.readFileSync(path.join(root,'public','assets','narrow-range-filter.js'),'utf8')
if(!script.includes('song.hidden=!match')||!script.includes('from>=floor')||!script.includes('to<=ceiling'))throw Error('Filter JS not wired')
console.log('Discovery UX check passed: '+songs.length+' filterable songs, Kizuna CTA, two companion routes')
