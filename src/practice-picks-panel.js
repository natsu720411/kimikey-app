import {practiceCandidates} from './practice-picks.js'
import {loadKaraokeNotes} from './karaoke-notes.js'
import {formatKeyShift} from './song-key-utils.js'
import {noteLabel} from './range-registers.js'
let context=null
let wired=false
export function updatePracticePicks(next){
 context=next
 const goal=document.querySelector('#practicePickGoal'),panel=document.querySelector('#practicePickPanel')
 if(!goal||!panel)return
 if(!wired){goal.addEventListener('change',render);panel.addEventListener('toggle',()=>{if(panel.open)render()});document.addEventListener('kimikey:karaoke-note-changed',()=>{if(panel.open)render()});wired=true}
 if(panel.open)render()
}
function render(){
 if(!context)return
 const {songs,range,openSong,preview}=context
 const root=document.querySelector('#practicePickResults'),goal=document.querySelector('#practicePickGoal'),status=document.querySelector('#practicePickStatus')
 if(!root||!goal||!status)return
 root.replaceChildren()
 if(!range){status.textContent='音域を測定、または手入力すると課題曲を選べます。';return}
 const results=practiceCandidates(songs,range,loadKaraokeNotes(),goal.value)
 status.textContent=(preview?'参考音域での試算。':'')+'確認済みの音域と端末内の歌唱記録から選定。音域内に収まる候補だけを表示します。'
 if(!results.length){root.textContent='条件に合う候補がありません。無理に音域を広げず、目的を切り替えてください。';return}
 for(const r of results){
  const b=document.createElement('button');b.type='button';b.className='fit-song-button'
  const title=document.createElement('strong');title.textContent=r.song.title+' / '+r.song.artist
  const detail=document.createElement('small');detail.textContent='練習キーの試案：'+formatKeyShift(r.shift)+'（'+(noteLabel(r.song.minMidi+r.shift)??'MIDI '+(r.song.minMidi+r.shift))+'〜'+(noteLabel(r.song.maxMidi+r.shift)??'MIDI '+(r.song.maxMidi+r.shift))+ '）・ '+r.reason
  const margin=document.createElement('small');margin.textContent='高音側 '+r.upper+'半音／低音側 '+r.lower+'半音の余裕'
  b.append(title,detail,margin);b.addEventListener('click',()=>openSong(r.song));root.append(b)
 }
}
