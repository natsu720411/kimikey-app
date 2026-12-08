import fs from 'node:fs'
import path from 'node:path'
const dir=path.join(process.cwd(),'dist')
const routes=['songs/happy-birthday-41','artists/man-with-a-mission-milet-4o8282','vocal-range-table','guides/narrow-range-songs','guides/high-note-songs']
for(const route of routes){
 const html=fs.readFileSync(path.join(dir,route,'index.html'),'utf8')
 if(!html.includes('intent-navigation-20261209')||!html.includes('intent-cta-tracking.js'))throw Error('Missing contextual entry '+route)
 if((html.match(/intent-navigation-20261209/g)||[]).length!==1)throw Error('Duplicate contextual entry '+route)
 if(!html.includes('rel="canonical"')&&!html.includes("rel='canonical'"))throw Error('Canonical lost '+route)
}
const artist=fs.readFileSync(path.join(dir,routes[1],'index.html'),'utf8')
if(!artist.includes('href="/songs/song-158/"'))throw Error('Song intent not routed to verified song')
const birthday=fs.readFileSync(path.join(dir,routes[0],'index.html'),'utf8')
if(!birthday.includes('lowG#')||!birthday.includes('hiB')||!birthday.includes('Happy Birthday to You'))throw Error('Disambiguation and range missing')
const js=fs.readFileSync(path.join(dir,'assets/intent-cta-tracking.js'),'utf8')
if(!js.includes('seo_intent_cta_click')||!js.includes('permittedGroups'))throw Error('Anonymous CTA tracking absent')
console.log('GSC intent navigation check passed: '+routes.length+' landing pages and private-safe CTA events')
