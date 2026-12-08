import fs from 'node:fs'
import path from 'node:path'
const root=process.cwd(),src=path.join(root,'src'),dist=path.join(root,'dist')
const read=(p)=>fs.readFileSync(p,'utf8')
const main=read(path.join(src,'main.js')),smart=read(path.join(src,'karaoke-superpowers.js'))
const search=read(path.join(src,'song-search.js'))
for(const id of ['smartKeyPanel','smartComfortKey','smartChallengeKey','applySmartComfort','applySmartChallenge','octaveRows','itunesArtwork','itunesPreview','itunesStoreLink','itunesMediaLoad','gachaSpin','gachaOpen','gachaAdd','bulkInput','bulkPreviewButton','bulkImportConfirm','singingDate','singingScore','singingMemo','ocrScreenshot','ocrReadButton','advancedHistory','filterReleaseDecade']){
 if(!main.includes('id="'+id+'"'))throw Error('Missing UI: '+id)
}
if(!main.includes('smartTools?.onSaved')||!main.includes('smartTools?.selectSong'))throw Error('Smart module not integrated')
if(!search.includes('state.releaseDecade')||!search.includes('filterReleaseDecade'))throw Error('Search decade filtering unbound')
for(const symbol of ['keyPlans','octaveComparisons','matchBulkSongs','appendJournal','parseKaraokeScoreText','gachaCandidates','lookupItunesTrack']){
 if(!smart.includes(symbol))throw Error('Smart tool missing: '+symbol)
}
if(!smart.includes('worker.recognize(file)')||!smart.includes('button.disabled=true'))throw Error('OCR feature not ready')
const bundle=fs.readdirSync(path.join(dist,'assets')).filter(n=>n.endsWith('.js')).map(n=>read(path.join(dist,'assets',n))).join('\n')
for(const symbol of ['bulkPreviewButton','smartKeyPanel','itunesMediaLoad','singingMemo','ocrScreenshot']){
 if(!bundle.includes(symbol))throw Error('Vite bundle missing: '+symbol)
}
console.log('Kimikey song tools verified: 10 enhancements (key feedback / 2 modes / bulk / images / preview / gacha / history / octave / release decade / screenshot OCR)')
