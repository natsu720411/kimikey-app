import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
const main=fs.readFileSync(path.join(root,'src','main.js'),'utf8')
const search=fs.readFileSync(path.join(root,'src','song-search.js'),'utf8')
const css=fs.readFileSync(path.join(root,'src','style.css'),'utf8')
const dist=path.join(root,'dist')
const bundles=fs.readdirSync(path.join(dist,'assets')).filter(f=>f.endsWith('.js')).map(f=>fs.readFileSync(path.join(dist,'assets',f),'utf8')).join('\n')
const requiredIds=['heroSongSearchForm','heroSongSearchInput','quickMeasureButton','rangePresetPanel','clearSampleRange','keyHero','rangeComparison','userRangeBar','songRangeBar','savedKeySummary']
for(const id of requiredIds){
  if(!main.includes('id="'+id+'"'))throw Error('Missing UI ID '+id)
  if(!bundles.includes(id))throw Error('Missing bundled UI ID '+id)
}
for(const hook of ['range_sample_preview','applyRangePreset','renderSongRangeComparison','heroFocusSongSearch','kimikey:karaoke-note-changed']){
  if(!main.includes(hook))throw Error('Missing UI binding '+hook)
}
for(const hook of ['getSongAnalysis','getSongNotes','search-saved-key','search-suggested-key']){
  if(!search.includes(hook))throw Error('Missing search card hook '+hook)
}
for(const klass of ['start-hero','key-hero','range-plot-track','search-saved-key','mobile-quick-nav']){
  if(!css.includes(klass))throw Error('Missing responsive style '+klass)
}
const index=fs.readFileSync(path.join(dist,'index.html'),'utf8')
if(!index.includes('id="app"'))throw Error('Main app node missing')
console.log('UI redesign checks passed: entry flow, presets, key comparison, saved keys, mobile navigation, production bundle')
