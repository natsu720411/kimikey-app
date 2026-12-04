import fs from 'node:fs'
const root=process.cwd()
const main=fs.readFileSync(root+'/src/main.js','utf8')
const search=fs.readFileSync(root+'/src/song-search.js','utf8')
const python=fs.readFileSync(root+'/scripts/google_free_seo_audit.py','utf8')
for(const marker of [
  "const linkedSong=SONGS.find",
  "if(linkedSong) {",
  "new URLSearchParams(location.search).has('song')",
  'id="manualRangePanel"',
  'id="pitchChallengePanel"',
  'id="applyManualRange"',
  'id="pitchChallengeComplete"',
  "trackUsageEvent('manual_range_saved')",
  "trackUsageEvent('pitch_challenge_day_complete'",
  "source:'recommendations'",
]){
  if(!main.includes(marker))throw Error('UX integration missing: '+marker)
}
if(!search.includes("trackAnalyticsEvent('song_search_no_results'"))throw Error('No-results event missing')
if(search.includes('query_text:')||search.includes('search_term:'))
  throw Error('Search text must not be sent to GA4')
for(const event of ['song_search_no_results','manual_range_saved','pitch_challenge_day_complete']){
  if(!python.includes('"'+event+'"'))throw Error('Google API event audit missing: '+event)
}
for(const file of [
  'src/manual-range.js','src/practice-challenge.js',
  '.github/workflows/mobile-ux-e2e.yml',
  'playwright.mobile.config.cjs',
]){
  if(!fs.existsSync(root+'/'+file))throw Error('Required new file missing: '+file)
}
console.log('Growth integration check passed: deep links, manual ranges, practice, anonymous GA4 events, mobile E2E')
