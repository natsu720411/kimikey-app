// Import source: public Japanese karaoke metadata collection (MIT-licensed repository).
// Source repository https://github.com/ghkim887/karaoke-search
// Source snapshot: 3c34677bb4fc0e63a8f39f451cd7dd6601002f7d (2026-09).
// Only factual artist/title/source URL are imported. NEVER infer lowest/highest notes.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { SONGS as BASE } from '../src/songs.js'
import { CATALOG_500_SONGS } from '../src/songs-catalog-500.js'
import { CATALOG_500_2_SONGS } from '../src/songs-catalog-500-2.js'
import { TRENDING_SONGS_20261205 } from '../src/songs-trending-20261205.js'
import { VERIFIED_CHART_CATALOG_20261208 } from '../src/songs-chart-picks-20261208.js'
import { KARAOKE_EXPANSION_SONGS } from '../src/songs-karaoke-expansion.js'

export const TARGET = 7000
export const SOURCE_SHA = '3c34677bb4fc0e63a8f39f451cd7dd6601002f7d'
export const SOURCE_URL = 'https://raw.githubusercontent.com/ghkim887/karaoke-search/' + SOURCE_SHA + '/apps/web/public/data/songs.json'
const CURRENT = [...BASE, ...CATALOG_500_SONGS, ...CATALOG_500_2_SONGS, ...TRENDING_SONGS_20261205, ...VERIFIED_CHART_CATALOG_20261208]
export const norm = value => String(value ?? '').normalize('NFKC').toLowerCase().replace(/[\s\u3000・･.,、。_‐‑–—\-!?！？()（）「」『』'"“”]/g, '')
const key = song => norm(song.artist) + '\u0000' + norm(song.title)
const exactly = song => String(song.artist) + '\u0000' + String(song.title)
const hasJapanese = value => /[\u3040-\u30ff\u3400-\u9fff]/.test(value)
const unwanted = /^(?:unknown|various artists|アーティスト不明|曲名不明|未定|不明|unknown artist|no title)$/i

function safeString(value, max=150) {
  const str=String(value??'').normalize('NFKC').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim()
  if(str.length<1||str.length>max||unwanted.test(str)||/https?:\/\//i.test(str))return null
  return str
}
export function extractRecord(record) {
  if(!record || typeof record!=='object')return null
  let title=safeString(record.title_primary,120)
  const originalArtist=safeString(record.artist_primary,120)
  const artist=originalArtist ? safeString(originalArtist.split(/\s*[|｜]\s*/)[0],120) : null
  if(!title||!artist||!hasJapanese(title+' '+artist))return null
  // Remove clearly extraneous parentheses that describe a TV/anime tie-in, but keep artistic subtitles.
  const adjusted=title.replace(/\s*\((?=[^)]*(?:\bOP\b|\bED\b|\bOST\b|主題歌|挿入歌|テレビアニメ|アニメ版))[^)]{1,55}\)\s*$/i,'').trim()
  if(adjusted)title=adjusted
  if(title===artist || title.length>100 || /^[\d_\-]+$/.test(title))return null
  const url=String(record.source_url??'')
  if(!/^https:\/\//.test(url)||url.length>350)return null
  const nums=record.karaoke_numbers
  if(!nums || !(nums.tj||nums.ky||nums.joysound))return null
  const sourceId=String(record.id??'').trim()
  if(!/^[a-z0-9-]{3,80}$/.test(sourceId))return null
  const score =
    (nums.tj?50:0)+(nums.ky?45:0)+(nums.joysound?20:0)+
    (sourceId.startsWith('blog-')?30:0)+(hasJapanese(title)?20:0)
  return {artist,title,sourceUrl:url,sourceId,score}
}
export function selectToTarget(records, existing=CURRENT, target=TARGET) {
  if(!Array.isArray(records))throw Error('Source karaoke catalog must be an array')
  const already=new Set(existing.map(key))
  const raw=new Set(existing.map(exactly))
  const demand=target - raw.size
  if(already.size!==raw.size) {
    // Previously published punctuation variants may count as distinct searchable IDs.
    // Do not silently rewrite or remove earlier songs.
    console.warn('Existing normalized duplicate variants: '+(raw.size-already.size))
  }
  if(demand<0)throw Error('Existing catalog exceeds target; do not delete songs automatically')
  const knownArtists=new Set(existing.map(s=>norm(s.artist)))
  const unique=new Map()
  for(const rec of records) {
    const value=extractRecord(rec)
    if(!value)continue
    const k=key(value)
    if(already.has(k))continue
    value.score+=knownArtists.has(norm(value.artist))?70:0
    if(!unique.has(k)||unique.get(k).score < value.score)unique.set(k,value)
  }
  const sorted=[...unique.values()].sort((a,b)=>b.score-a.score||a.artist.localeCompare(b.artist,'ja')||a.title.localeCompare(b.title,'ja'))
  const selected=[]
  const resultKeys=new Set(already)
  for(const item of sorted) {
    if(selected.length===demand)break
    const k=key(item)
    if(resultKeys.has(k))continue
    resultKeys.add(k)
    selected.push({
      artist:item.artist,title:item.title,rangeVerified:false,catalogOnly:true,
      catalogSource:'日本語カラオケ公開楽曲データ',sourceUrl:item.sourceUrl,
      sourceRecordId:item.sourceId,
    })
  }
  if(selected.length!==demand)throw Error('Not enough validated unique karaoke songs: '+selected.length+' of '+demand+' requested; do not invent songs')
  const exact=new Set([...existing,...selected].map(exactly))
  if(exact.size!==target)throw Error('Exact searchable count mismatch: '+exact.size+' / '+target)
  return {selected,baseline:raw.size,total:exact.size,qualified:unique.size}
}
export function writeSnapshot(file,selected) {
  const lines=[
    '// Japanese karaoke song/artist metadata only; ranges NOT verified.',
    '// Source MIT repository https://github.com/ghkim887/karaoke-search',
    '// Source SHA '+SOURCE_SHA,
    '// Original source record links preserved in each song. No lyrics, artwork or audio.',
    'export const KARAOKE_EXPANSION_SONGS = '+JSON.stringify(selected,null,0),
    '',
  ]
  fs.writeFileSync(file,lines.join('\n'),'utf8')
}
async function loadRemote(){
  const response=await fetch(SOURCE_URL,{headers:{'User-Agent':'KimikeySongCatalog/1.0 (https://kimikey-app.vercel.app/; metadata-only)'}})
  if(!response.ok)throw Error('Source dataset returned HTTP '+response.status)
  const length=Number(response.headers.get('content-length')||0)
  if(length>25_000_000)throw Error('Unexpected source dataset size')
  const body=await response.text()
  if(body.length>25_000_000)throw Error('Source dataset exceeded 25MB safety limit')
  return JSON.parse(body)
}
async function main(){
  const args=process.argv.slice(2)
  const refresh=args.includes('--refresh')
  const inputPos=args.indexOf('--input')
  if(inputPos!==-1&&!args[inputPos+1])throw Error('--input requires a JSON source file')
  const out=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../src/songs-karaoke-expansion.js')
  const present=new Set([...CURRENT,...KARAOKE_EXPANSION_SONGS].map(exactly))
  if(!refresh&&inputPos===-1&&present.size===TARGET) {
    console.log('Karaoke search catalog already frozen in Git: '+present.size+' unique songs; no network request')
    return
  }
  const data=inputPos!==-1?JSON.parse(fs.readFileSync(args[inputPos+1],'utf8')):await loadRemote()
  const result=selectToTarget(data)
  writeSnapshot(out,result.selected)
  console.log('Karaoke 7k import: '+result.baseline+' existing + '+result.selected.length+' sourced search-only additions = '+result.total+' unique; qualified unique candidates '+result.qualified)
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  main().catch(error=>{console.error('Karaoke catalog expansion aborted:',error.message);process.exitCode=1})
}
