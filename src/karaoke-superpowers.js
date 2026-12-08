import {keyPlans,octaveComparisons,matchBulkSongs,gachaCandidates,loadJournal,appendJournal,parseKaraokeScoreText} from './karaoke-smart-tools.js'
import {lookupItunesTrack} from './itunes-media.js'
import {loadSetlist,addSetlistSong,SETLIST_LIMIT} from './setlist.js'
import {loadKaraokeNotes} from './karaoke-notes.js'
import {getSongLowMidi,getSongHighMidi} from './song-key-utils.js'
const id=s=>s.artist+'\u0000'+s.title
const $=selector=>document.querySelector(selector)
const noteName=midi=>{
 const letters=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']
 return letters[((Math.round(midi)%12)+12)%12]+(Math.floor(midi/12)-1)
}
const keyLabel=n=>n===0?'原キー':n>0?'+'+n:String(n)
const setText=(selector,value)=>{const el=$(selector);if(el)el.textContent=String(value)}
const day=()=>new Date().toLocaleDateString('sv-SE')
function loadOcrLibrary(){
 return new Promise((resolve,reject)=>{
  if(window.Tesseract?.createWorker)return resolve(window.Tesseract)
  const script=document.createElement('script')
  script.src='https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js'
  script.async=true
  script.onload=()=>window.Tesseract?.createWorker?resolve(window.Tesseract):reject(Error('OCRエンジンを読み込めません'))
  script.onerror=()=>reject(Error('OCRライブラリの通信に失敗しました'))
  document.head.appendChild(script)
 })
}
export function initKaraokeSuperpowers({getSongs,getRange,getSelectedSong,openSong,refreshSetlist,trackEvent}){
 let bulkCandidate=null,latestGacha=null,mediaTicket=0,worker=null
 const after=(event,props={})=>trackEvent?.(event,props)
 const songTitle=()=>getSelectedSong()?.title??''
 const selectSong=s=>{
  const plan=$("#smartKeyPanel"),oct=$("#octavePanel"),media=$("#itunesMediaPanel")
  if(!s)return
  if(plan)plan.classList.add('hidden')
  if(oct)oct.classList.add('hidden')
  if(media)media.classList.remove('hidden')
  const image=$('#itunesArtwork')
  if(image){image.hidden=true;image.removeAttribute('src')}
  const audio=$('#itunesPreview')
  if(audio){audio.pause();audio.hidden=true;audio.removeAttribute('src');audio.load()}
  const link=$('#itunesStoreLink')
  if(link){link.hidden=true;link.removeAttribute('href')}
  setText('#itunesMediaStatus','Appleの正規楽曲情報を照合して画像・試聴を表示できます。')
  mediaTicket++
  const low=getSongLowMidi(s),high=getSongHighMidi(s)
  if(!Number.isFinite(low)||!Number.isFinite(high)){
   setText('#smartKeyExplanation','曲の最低音・最高音の資料が未確認のため、キー診断を表示できません。')
   return
  }
  const notes=loadKaraokeNotes()
  const plans=keyPlans(s,getRange(),notes[id(s)])
  if(plan){plan.classList.toggle('hidden',!plans)}
  if(plans){
   setText('#smartKeyExplanation',plans.comfort.reason+'。個人差があるため実際に歌いながら調整してください。')
   setText('#smartComfortKey',keyLabel(plans.comfort.shift))
   setText('#smartChallengeKey',keyLabel(plans.challenge.shift))
   const comfortBtn=$('#applySmartComfort'),challengeBtn=$('#applySmartChallenge')
   if(comfortBtn)comfortBtn.onclick=()=>applyKey(plans.comfort.shift,'comfort')
   if(challengeBtn)challengeBtn.onclick=()=>applyKey(plans.challenge.shift,'challenge')
  }
  if(oct)oct.classList.remove('hidden')
  renderOctaves(s,plans?.comfort.shift??0)
  renderHistory(s)
 }
 function applyKey(shift,mode){
  const input=$('#karaokeSongKey')
  if(input){
   input.value=String(shift)
   input.dispatchEvent(new Event('change',{bubbles:true}))
  }
  renderOctaves(getSelectedSong(),shift)
  setText('#smartKeyChoiceStatus','キー'+keyLabel(shift)+'を記録欄に設定しました。歌いやすさを確認して保存できます。')
  after('key_plan_selected',{plan_type:mode})
 }
 function renderOctaves(song,shift){
  const list=$('#octaveRows')
  if(!song||!list)return
  list.replaceChildren()
  for(const row of octaveComparisons(song,shift)){
   const p=document.createElement('p')
   p.textContent=row.label+'：'+noteName(row.low)+' 〜 '+noteName(row.high)
   list.append(p)
  }
  setText('#octaveNote','キー'+keyLabel(shift)+'を基準とした高さの比較です。オク下で歌うこととカラオケ機器のキー変更は別です。')
 }
 function renderHistory(song){
  const list=$('#advancedHistory')
  if(!list)return
  list.replaceChildren()
  const entries=loadJournal().filter(r=>r.id===id(song)).slice(0,10)
  if(!entries.length){list.textContent='まだ詳細な歌唱記録はありません。';return}
  for(const e of entries){
   const row=document.createElement('div')
   row.className='advanced-history-entry'
   const label=document.createElement('strong')
   label.textContent=e.date+' ・ '+e.status+' ・ キー'+keyLabel(e.keyShift)+(e.score!==null?' ・ '+e.score+'点':'')
   const memo=document.createElement('p')
   memo.textContent=e.memo||'メモなし'
   row.append(label,memo);list.append(row)
  }
 }
 function onSaved(song,status,keyShift){
  const date=$('#singingDate')?.value||day()
  const score=$('#singingScore')?.value??''
  const memo=$('#singingMemo')?.value??''
  const ok=appendJournal(id(song),{date,status,keyShift,score,memo})
  if(ok){
   renderHistory(song)
   setText('#advancedSaveFeedback','日付・採点・メモを端末に保存しました。')
   after('karaoke_history_saved',{has_score:score!==''?'yes':'no',has_memo:memo?'yes':'no'})
  }else setText('#advancedSaveFeedback','追加履歴は保存できませんでした。日付・点数（0〜100）を確認してください。')
  return ok
 }
 // A single recent date is a default; every save can use another date.
 if($('#singingDate'))$('#singingDate').value=day()
 $('#karaokeSongKey')?.addEventListener('change',()=>{
  const song=getSelectedSong()
  const shift=Number($('#karaokeSongKey').value)
  if(song&&Number.isInteger(shift))renderOctaves(song,shift)
 })
 $('#bulkPreviewButton')?.addEventListener('click',()=>{
  bulkCandidate=matchBulkSongs($('#bulkInput')?.value??'',getSongs())
  setText('#bulkPreviewStatus',bulkCandidate.found.length+'曲が一致／'+bulkCandidate.ambiguous.length+'曲が同名などで特定不可／'+bulkCandidate.missing.length+'曲が未登録')
  const list=$('#bulkPreviewList')
  list?.replaceChildren()
  for(const song of bulkCandidate.found.slice(0,40)){
   const item=document.createElement('li');item.textContent=song.artist+' / '+song.title;list.append(item)
  }
  const confirm=$('#bulkImportConfirm')
  if(confirm)confirm.disabled=!bulkCandidate.found.length
  after('bulk_song_preview',{match_bucket:bulkCandidate.found.length?'matched':'empty'})
 })
 $('#bulkImportConfirm')?.addEventListener('click',()=>{
  if(!bulkCandidate)return
  const existing=new Set(loadSetlist())
  const additions=bulkCandidate.found.filter(s=>!existing.has(id(s)))
  let count=0
  for(const song of additions){
   if(loadSetlist().length>=SETLIST_LIMIT)break
   if(addSetlistSong(id(song)))count++
  }
  setText('#bulkPreviewStatus',count+'曲をセットリストに追加しました（最大'+SETLIST_LIMIT+'曲）。未登録・曖昧な曲は追加していません。')
  refreshSetlist?.()
  bulkCandidate=null
  $('#bulkImportConfirm').disabled=true
  after('bulk_song_import',{added_bucket:count?'added':'none'})
 })
 $('#gachaSpin')?.addEventListener('click',()=>{
  const select=$('#gachaDecade')
  const decade=select?.value?Number(select.value):null
  const fitOnly=Boolean($('#gachaFit')?.checked)
  const pool=gachaCandidates(getSongs(),getRange(),{decade,fitOnly})
  if(!pool.length){setText('#gachaResult','該当する曲がありません。年代や声域条件を変更してください。');return}
  const random=window.crypto?.getRandomValues
    ?window.crypto.getRandomValues(new Uint32Array(1))[0]/4294967296:Math.random()
  latestGacha=pool[Math.floor(random*pool.length)]
  setText('#gachaResult',latestGacha.title+' / '+latestGacha.artist+'（'+(latestGacha.lowLabel||noteName(getSongLowMidi(latestGacha)))+'〜'+(latestGacha.highLabel||noteName(getSongHighMidi(latestGacha)))+'）')
  const b=$('#gachaOpen'),add=$('#gachaAdd')
  if(b)b.disabled=false
  if(add)add.disabled=false
  after('karaoke_gacha_play',{with_range_filter:fitOnly?'yes':'no'})
 })
 $('#gachaOpen')?.addEventListener('click',()=>{if(latestGacha)openSong(latestGacha)})
 $('#gachaAdd')?.addEventListener('click',()=>{
  if(!latestGacha)return
  const ok=addSetlistSong(id(latestGacha))
  setText('#gachaResult',ok?'セットリストへ追加しました：'+latestGacha.title:'追加できません（40曲を超えた可能性があります）')
  if(ok)refreshSetlist?.()
 })
 $('#itunesMediaLoad')?.addEventListener('click',async()=>{
  const song=getSelectedSong();if(!song)return
  const n=++mediaTicket
  const btn=$('#itunesMediaLoad')
  btn.disabled=true
  setText('#itunesMediaStatus','Appleの曲名・アーティストを照合しています…')
  try{
   const match=await lookupItunesTrack(song)
   if(n!==mediaTicket)return
   if(!match){setText('#itunesMediaStatus','一致する正規音源が見つかりませんでした。別アーティストの画像・試聴は表示しません。');return}
   const img=$('#itunesArtwork'),audio=$('#itunesPreview'),link=$('#itunesStoreLink')
   if(img&&match.artworkUrl){img.src=match.artworkUrl;img.alt=song.title+'のアルバムアート（iTunes提供）';img.hidden=false}
   if(audio&&match.previewUrl){audio.src=match.previewUrl;audio.hidden=false}
   if(link){link.href=match.trackViewUrl;link.hidden=false}
   setText('#itunesMediaStatus','画像・プレビューはiTunes提供。曲の確認用です。試聴はAppleが提供している曲のみ表示します。')
   after('itunes_track_lookup',{found:'yes'})
  }catch{
   if(n===mediaTicket)setText('#itunesMediaStatus','Appleから取得できませんでした。通信環境を確認してください。')
  }finally{btn.disabled=false}
 })
 $('#ocrReadButton')?.addEventListener('click',async()=>{
  const input=$('#ocrScreenshot'),file=input?.files?.[0],button=$('#ocrReadButton')
  if(!file||!file.type.startsWith('image/')||file.size>8*1024*1024){
   setText('#ocrStatus','8MB以内の採点画像を選択してください。');return
  }
  button.disabled=true
  setText('#ocrStatus','端末内で読み取り中。初回はOCRエンジンと日本語学習データをダウンロードします。')
  try{
   const engine=await loadOcrLibrary()
   if(!worker)worker=await engine.createWorker('jpn+eng',1)
   const result=await worker.recognize(file)
   const text=result?.data?.text??''
   const score=parseKaraokeScoreText(text)
   if(score===null){setText('#ocrStatus','点数を特定できませんでした。画像を確認して点数を手入力してください。');return}
   const scoreInput=$('#singingScore')
   if(scoreInput)scoreInput.value=String(score)
   setText('#ocrStatus',score+'点と読み取れました。誤認識の可能性があります。点数を確認して「この曲の記録を保存」を押してください。')
   after('karaoke_score_ocr',{recognized:'yes'})
  }catch{
   setText('#ocrStatus','画像の読み取りに失敗しました。点数を直接入力できます。')
  }finally{button.disabled=false}
 })
 return {selectSong,onSaved,renderHistory}
}
