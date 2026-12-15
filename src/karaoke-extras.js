import {loadSetlist,addSetlistSong,removeSetlistSong,moveSetlistSong,exportSetlistCsv} from './setlist.js'
import {loadKaraokeNotes} from './karaoke-notes.js'

const identity=s=>s.artist+'\u0000'+s.title
const ISSUE_URL='https://github.com/natsu720411/kimikey-app/issues/new'
function githubRequestUrl(song){
  const title=song?.title?.trim()||''
  const artist=song?.artist?.trim()||''
  const suffix=(title||artist)?artist+' / '+title:'曲名・アーティストを入力'
  // Issue template requires explicit submission by the visitor; no backend or token involved.
  return ISSUE_URL+'?template=song-range-request.yml&title='+
    encodeURIComponent('[音域リクエスト] '+suffix)
}
function announce(node,text){
  if(node)node.textContent=text
}
export function initKaraokeExtras({getSongs,getFavorites,openSong,trackEvent}){
  const list=document.querySelector('#setlistSongs')
  const picker=document.querySelector('#setlistSongPicker')
  const feedback=document.querySelector('#setlistFeedback')
  const requestBtn=document.querySelector('#requestSongRange')
  const evidenceBtn=document.querySelector('#submitSongEvidence')
  const manualTitle=document.querySelector('#requestSongTitle')
  const manualArtist=document.querySelector('#requestSongArtist')
  const manualBtn=document.querySelector('#sendSongRequest')
  let selected=null

  function refresh(){
    if(!list||!picker)return
    const source=getSongs()
    const known=new Map(source.map(song=>[identity(song),song]))
    const record=loadKaraokeNotes()
    const saved=loadSetlist()
    list.replaceChildren()
    for(const [i,id] of saved.entries()){
      const song=known.get(id)
      if(!song)continue
      const row=document.createElement('div')
      row.className='setlist-row'
      const label=document.createElement('button')
      label.type='button'
      label.className='setlist-song-link'
      label.textContent=(i+1)+'. '+song.title+' / '+song.artist+
        (record[id]?' ・ '+record[id].status+'（キー'+
        (record[id].keyShift>0?'+':'')+record[id].keyShift+'）':'')
      label.addEventListener('click',()=>openSong(song))
      const controls=document.createElement('div')
      controls.className='setlist-actions'
      const action=(name,execute,disabled=false)=>{
        const btn=document.createElement('button')
        btn.type='button'
        btn.textContent=name
        btn.disabled=disabled
        btn.setAttribute('aria-label',song.title+'：'+name)
        btn.addEventListener('click',()=>{
          const ok=execute()
          if(ok){refresh();announce(feedback,'セットリストを更新しました')}
          else announce(feedback,'この操作はできません')
        })
        return btn
      }
      controls.append(
        action('↑',()=>moveSetlistSong(id,-1),i===0),
        action('↓',()=>moveSetlistSong(id,1),i===saved.length-1),
        action('削除',()=>removeSetlistSong(id))
      )
      row.append(label,controls)
      list.append(row)
    }
    if(!list.children.length){
      const empty=document.createElement('p')
      empty.className='personal-empty'
      empty.textContent='曲を選択して追加すると歌う順番を保存できます'
      list.append(empty)
    }
    const choices=new Set([...getFavorites(),...Object.keys(record)])
    for(const song of source.slice(0,35))choices.add(identity(song))
    picker.replaceChildren()
    const initial=document.createElement('option')
    initial.value=''
    initial.textContent='曲を選択（お気に入り・記録済みを優先）'
    picker.append(initial)
    for(const id of choices){
      if(saved.includes(id)||!known.has(id))continue
      const song=known.get(id)
      const option=document.createElement('option')
      option.value=id
      option.textContent=song.title+' / '+song.artist
      picker.append(option)
    }
  }
  document.querySelector('#addSetlistSong')?.addEventListener('click',()=>{
    const id=picker?.value
    if(!id)return announce(feedback,'追加する曲を選択してください')
    if(addSetlistSong(id)){
      refresh()
      announce(feedback,'セットリストに追加しました')
      trackEvent('karaoke_setlist_add')
    }else announce(feedback,'保存できませんでした（最大40曲）')
  })
  document.querySelector('#addSelectedToSetlist')?.addEventListener('click',()=>{
    if(!selected)return
    const ok=addSetlistSong(identity(selected))
    if(ok){refresh();announce(feedback,'セットリストに追加しました');trackEvent('karaoke_setlist_add')}
    else announce(feedback,'保存できませんでした（最大40曲）')
  })
  document.querySelector('#exportSetlist')?.addEventListener('click',()=>{
    const known=new Map(getSongs().map(s=>[identity(s),s]))
    const contents=exportSetlistCsv(loadSetlist(),id=>known.get(id),loadKaraokeNotes())
    const blob=new Blob([contents],{type:'text/csv;charset=utf-8'})
    const url=URL.createObjectURL(blob)
    const link=document.createElement('a')
    link.href=url;link.download='kimikey-setlist.csv'
    document.body.appendChild(link);link.click();link.remove()
    setTimeout(()=>URL.revokeObjectURL(url),1000)
  })
  function updateSelected(song){
    selected=song
    if(evidenceBtn)evidenceBtn.hidden=!song
    if(!requestBtn)return
    const hasVerifiedRange=Boolean(song?.rangeVerified===true && /^https:\/\//.test(song?.rangeSource||''))
    requestBtn.hidden=!song||hasVerifiedRange
    if(!hasVerifiedRange&&song)requestBtn.textContent='この曲の音域登録をリクエスト'
  }
  evidenceBtn?.addEventListener('click',()=>{
    if(!selected)return
    window.open(githubRequestUrl(selected),'_blank','noopener,noreferrer')
  })
  requestBtn?.addEventListener('click',()=>{
    if(!selected)return
    trackEvent('song_range_requested',{request_source:'song_analysis'})
    window.open(githubRequestUrl(selected),'_blank','noopener,noreferrer')
  })
  manualBtn?.addEventListener('click',()=>{
    const title=manualTitle?.value?.trim().slice(0,120)||''
    const artist=manualArtist?.value?.trim().slice(0,120)||''
    const message=document.querySelector('#requestSongFeedback')
    if(!title||!artist)return announce(message,'曲名とアーティストを両方入力してください')
    trackEvent('song_range_requested',{request_source:'manual_form'})
    window.open(githubRequestUrl({title,artist}),'_blank','noopener,noreferrer')
    announce(message,'GitHubで曲名を確認し、フォームを送信してください（ログインが必要です）。')
  })
  refresh()
  return {refresh,updateSelected}
}
