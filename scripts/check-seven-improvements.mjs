import fs from 'node:fs'
import path from 'node:path'
const root=process.cwd()
const src=fs.readFileSync(path.join(root,'src/main.js'),'utf8')
const html=fs.readFileSync(path.join(root,'dist/index.html'),'utf8')
const jsDir=path.join(root,'dist/assets')
const scripts=fs.readdirSync(jsDir).filter(f=>f.endsWith('.js'))
const combined=scripts.map(f=>fs.readFileSync(path.join(jsDir,f),'utf8')).join('\n')
for(const token of ['setlistSongPicker','addSelectedToSetlist','requestSongRange','requestSongTitle','pitchQualityStatus']){
 if(!src.includes(token))throw Error('Missing interactive seven-improvement UI: '+token)
}
if(!src.includes("import('./songs-ui.js')"))throw Error('Song catalog must load in a separate module')
if(!html.includes('/assets/'))throw Error('Vite entry script missing')
if(!combined.includes('karaoke_setlist_add')||!combined.includes('song_range_requested'))
 throw Error('New GA4 events not reachable in built files')
if(!fs.existsSync(path.join(root,'.github/ISSUE_TEMPLATE/song-range-request.yml')))
 throw Error('GitHub issue request template missing')
const entryPath=html.match(/<script\b[^>]*\bsrc="([^"]+\.js)"/i)?.[1]
if(!entryPath)throw Error('No entry script tag in built HTML')
const entrySize=fs.statSync(path.join(root,'dist',entryPath.replace(/^\//,''))).size
// The main entry is smaller now because song catalog loads as an independently cached chunk.
if(entrySize>350000)throw Error('Main JavaScript entry unexpectedly large: '+entrySize)
console.log('Seven-improvement check passed: main entry '+entrySize+' bytes, '+scripts.length+' JS chunks, setlist/request/pitch modules wired')
