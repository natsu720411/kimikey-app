import { calculateSongKey, getSongLowMidi, getSongHighMidi } from './song-key-utils.js'
import { normalizeSearchText } from './song-search.js'

const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const identity = song => String(song.artist) + '\u0000' + String(song.title)
export const KARAOKE_JOURNAL_KEY = 'kimikey-karaoke-journal-v1'
export const KARAOKE_JOURNAL_LIMIT = 300

export function keyPlans(song, range, latest = null) {
  const low=getSongLowMidi(song),high=getSongHighMidi(song)
  if(!Number.isFinite(low)||!Number.isFinite(high)||low>high)return null
  const base=calculateSongKey(song,range)
  if(!base)return null
  let comfortable=base.shift,reason='声域から計算した基本のおすすめキー'
  if(latest && Number.isInteger(latest.keyShift) && Math.abs(latest.keyShift)<=6) {
    const shifted = latest.status==='高かった' ? latest.keyShift-1
      : latest.status==='低かった' ? latest.keyShift+1
      : latest.status==='歌えた' ? latest.keyShift : null
    if(shifted!==null){
      comfortable=clamp(shifted,-6,6)
      reason=latest.status==='高かった'?'前回「高かった」ため1つ下げた試案'
        :latest.status==='低かった'?'前回「低かった」ため1つ上げた試案'
        :'前回「歌えた」キーを維持した試案'
    }
  }
  const challenge=comfortable < 6 ? comfortable+1 : comfortable
  const userLow=range.comfortLowestMidi ?? range.limitLowestMidi
  const userHigh=range.comfortHighestMidi ?? range.limitHighestMidi
  const evaluation = shift => ({
    shift,low:low+shift,high:high+shift,
    fits: Number.isFinite(userLow)&&Number.isFinite(userHigh)
      && low+shift>=userLow&&high+shift<=userHigh
  })
  return {comfort:{...evaluation(comfortable),reason},challenge:{
    ...evaluation(challenge),reason:challenge===comfortable?'設定可能な上限キー':'高音に挑戦する1半音上の試案。無理に発声しないでください'
  },baseShift:base.shift}
}
export function octaveComparisons(song, shift=0) {
  const low=getSongLowMidi(song),high=getSongHighMidi(song)
  if(!Number.isFinite(low)||!Number.isFinite(high)||!Number.isInteger(shift))return []
  return [
    {label:'オク下（-12）',octave:-1,low:low+shift-12,high:high+shift-12},
    {label:'通常の高さ',octave:0,low:low+shift,high:high+shift},
    {label:'オク上（+12）',octave:1,low:low+shift+12,high:high+shift+12},
  ]
}
export function matchBulkSongs(input,songs,limit=100){
  const byTitle=new Map(),byFull=new Map()
  for(const song of songs) {
    const key=normalizeSearchText(song.artist)+'|'+normalizeSearchText(song.title)
    byFull.set(key,song)
    const t=normalizeSearchText(song.title)
    if(!byTitle.has(t))byTitle.set(t,[])
    byTitle.get(t).push(song)
  }
  const lines=String(input??'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean).slice(0,limit)
  const found=[],ambiguous=[],missing=[],seen=new Set()
  for(const raw of lines){
    let song=null
    const parts=raw.split(/\s*(?:\/|／|\s+-\s+|\s+–\s+)\s*/).map(s=>s.trim()).filter(Boolean)
    if(parts.length===2) {
      song=byFull.get(normalizeSearchText(parts[0])+'|'+normalizeSearchText(parts[1]))
        ?? byFull.get(normalizeSearchText(parts[1])+'|'+normalizeSearchText(parts[0]))
    } else if(parts.length===1){
      const matches=byTitle.get(normalizeSearchText(raw))||[]
      if(matches.length===1)song=matches[0]
      else if(matches.length>1){ambiguous.push(raw);continue}
    }
    if(song){const id=identity(song);if(!seen.has(id)){found.push(song);seen.add(id)}}
    else missing.push(raw)
  }
  return {found,ambiguous,missing,totalLines:lines.length}
}
export function gachaCandidates(songs,range,{decade=null,fitOnly=false}={}){
  return songs.filter(s=>{
    const low=getSongLowMidi(s),high=getSongHighMidi(s)
    if(s.rangeVerified!==true||!Number.isFinite(low)||!Number.isFinite(high))return false
    if(Number.isInteger(decade)&&(!Number.isInteger(s.year)||s.year<decade||s.year>decade+9))return false
    if(fitOnly){
      const rec=range?calculateSongKey(s,range):null
      if(!rec||(!rec.fitsComfort&&!rec.fitsLimit))return false
    }
    return true
  })
}
export function validateJournalEntry(value){
  if(!value||typeof value!=='object')return null
  if(!['練習中','歌えた','高かった','低かった'].includes(value.status))return null
  const keyShift=Number(value.keyShift),score=value.score===''||value.score==null?null:Number(value.score)
  if(!Number.isInteger(keyShift)||keyShift < -12||keyShift > 12||score!==null&&(!Number.isFinite(score)||score<0||score>100))return null
  const date=String(value.date||'').slice(0,10)
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(Date.parse(date+'T00:00:00Z')))return null
  const memo=String(value.memo??'').slice(0,240)
  const createdAt=Number(value.createdAt)||Date.now()
  return {date,keyShift,status: value.status,score:score===null?null:Math.round(score*1000)/1000,memo,createdAt}
}
export function loadJournal(storage=globalThis.localStorage){
  try{
    const data=JSON.parse(storage.getItem(KARAOKE_JOURNAL_KEY)||'[]')
    if(!Array.isArray(data))return []
    return data.slice(0,KARAOKE_JOURNAL_LIMIT).map(r=>{
      if(!r||typeof r.id!=='string'||r.id.length>300||!r.id.includes('\u0000'))return null
      const value=validateJournalEntry(r)
      return value?{id:r.id,...value}:null
    }).filter(Boolean)
  }catch{return []}
}
export function appendJournal(id,value,storage=globalThis.localStorage){
  if(typeof id!=='string'||id.length>300||!id.includes('\u0000'))return false
  const valid=validateJournalEntry(value);if(!valid)return false
  try{
    const entries=[{id,...valid},...loadJournal(storage)].slice(0,KARAOKE_JOURNAL_LIMIT)
    storage.setItem(KARAOKE_JOURNAL_KEY,JSON.stringify(entries))
    return true
  }catch{return false}
}
// OCR is advisory only: never auto-save or infer artist/title/grade from numbers alone.
export function parseKaraokeScoreText(text){
  const input=String(text??'').normalize('NFKC')
  if(!/(?:得点|点数|採点|score|SCORE)/i.test(input))return null
  const candidates=[...input.matchAll(/(?:得点|点数|採点結果|採点|総合得点|SCORE)\s*[:：]?\s*(\d{1,3}(?:\.\d{1,3})?)(?:\s*点)?/gi)]
    .map(m=>Number(m[1])).filter(v=>v>=0&&v<=100)
  if(candidates.length!==1)return null
  return candidates[0]
}
