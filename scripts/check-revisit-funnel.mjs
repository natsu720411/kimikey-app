import fs from 'node:fs'
import path from 'node:path'
const root=process.cwd()
const main=fs.readFileSync(path.join(root,'src/main.js'),'utf8')
const search=fs.readFileSync(path.join(root,'src/song-search.js'),'utf8')
const report=fs.readFileSync(path.join(root,'scripts/google_free_seo_audit.py'),'utf8')
const dist=path.join(root,'dist')
const files=fs.readdirSync(path.join(dist,'assets')).filter(name=>name.endsWith('.js'))
const bundle=files.map(name=>fs.readFileSync(path.join(dist,'assets',name),'utf8')).join('\n')
for(const id of ['resumeSongCard','resumeSongButton','resumeFindSongs','resumeSongName','resumeSongDetail']){
 if(!main.includes('id="'+id+'"'))throw Error('Missing resume UI: '+id)
 if(!bundle.includes(id))throw Error('Missing compiled resume UI: '+id)
}
for(const keyword of ['pickResumeSong','returning_saved_context','saved_song_reopened','result_to_song_search']){
 if(!main.includes(keyword))throw Error('Resume instrumentation missing: '+keyword)
}
if(!search.includes("song_search_results_view"))throw Error('Search engagement event missing')
if(/song_title:\s*song\.title|artist_name:\s*song\.artist/.test(search))throw Error('Potentially identifying song titles emitted to analytics')
for(const event of ['song_search_results_view','saved_song_reopened','returning_saved_context','seo_intent_cta_click']){
 if(!report.includes('"'+event+'"'))throw Error('Weekly reporting event not included: '+event)
}
console.log('Revisit and GA4 funnel checks passed: resume card, anonymous search usage, saved-song reuse and weekly reporting')
