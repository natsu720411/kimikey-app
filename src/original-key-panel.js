import {originalKeyMatches,artistMatches,compareRanges,validRange} from './original-key-fit.js'
import {noteLabel,noteMidi} from './range-registers.js'
const label=m=>noteLabel(m)??('MIDI '+m)
export function renderOriginalKeyPanel({songs,range,openSong,preview=false,trackEvent}){
 const root=document.querySelector('#originalKeyResults'),artists=document.querySelector('#artistFitResults'),summary=document.querySelector('#originalKeySummary'),artistSummary=document.querySelector('#artistFitSummary')
 if(!root||!artists||!summary||!artistSummary)return
 root.replaceChildren();artists.replaceChildren()
 const oldPanel=artists.closest('details');if(oldPanel)oldPanel.ontoggle=null
 const compare=document.querySelector('#compareFriendRange')
 if(compare)compare.onclick=()=>{
   const out=document.querySelector('#friendRangeResult')
   if(!out)return
   const low=noteMidi(document.querySelector('#friendLow')?.value),high=noteMidi(document.querySelector('#friendHigh')?.value)
   const result=compareRanges(range,{low,high})
   out.textContent=!result?'自分の音域を設定し、相手の最低音・最高音を入力してください。':result.overlap?'共通音域：'+label(result.overlap.low)+'〜'+label(result.overlap.high)+'（'+result.sharedNotes+'音、半音単位）':'共通の音域はありません。'
 }
 const friendResult=document.querySelector('#friendRangeResult')
 if(friendResult)friendResult.textContent=''
 if(!validRange(range?.low,range?.high)){
   summary.textContent='音域を測定、または手入力してください。'
   artistSummary.textContent='音域設定後に比較できます。'
   return
 }
 const matches=originalKeyMatches(songs,range)
 const prefix=preview?'参考音域での試算：':range.label+'での比較：'
 summary.textContent=prefix+matches.length.toLocaleString('ja-JP')+'曲が原キーの音域内。上下に余裕のある順に表示します。'
 artistSummary.textContent=prefix+'音域確認済みの曲が5曲以上あるアーティストを対象に、原キーで音域内に収まる割合で比較します。'
 function songButton(song,detail,source){
   const a=document.createElement('button');a.type='button';a.className='fit-song-button'
   const title=document.createElement('strong');title.textContent=song.title+' / '+song.artist
   const desc=document.createElement('small');desc.textContent=detail
   a.append(title,desc);a.addEventListener('click',()=>{trackEvent?.('song_selected',{source,range_available:'yes'});openSong(song)});return a
 }
 if(!matches.length)root.textContent='原キーで収まる確認済み曲がありません。従来のキー調整付きおすすめをご利用ください。'
 else {
   let shown=0
   const more=document.createElement('button');more.type='button';more.className='more-recommendations-button'
   function next(){more.remove();const end=Math.min(shown+10,matches.length);for(;shown<end;shown++){const m=matches[shown];root.append(songButton(m.song,(shown+1)+'位 ・ '+label(m.song.minMidi)+'〜'+label(m.song.maxMidi)+' ・ 上に'+m.upper+' / 下に'+m.lower+'半音の余裕','original_key_rank'))}if(shown<matches.length){more.textContent='さらに表示（'+shown+' / '+matches.length+'曲）';root.append(more)}}
   more.addEventListener('click',next);next()
 }
 const artistPanel=artists.closest('details')
 let rendered=false
 const renderArtists=()=>{
 if(rendered)return
 rendered=true
 const groups=artistMatches(songs,range)
 if(!groups.length)artists.textContent='比較できるアーティストがありません。'
 for(const g of groups.slice(0,10)){
   const panel=document.createElement('details');panel.className='artist-fit-group'
   const heading=document.createElement('summary');heading.textContent=g.artist+'：'+Math.round(g.ratio*100)+'%（'+g.fit+'/'+g.total+'曲）';panel.append(heading)
   for(const song of g.songs.slice(0,5))panel.append(songButton(song,label(song.minMidi)+'〜'+label(song.maxMidi),'artist_fit'))
   if(g.fit>5){const note=document.createElement('p');note.textContent='上位5曲を表示しています。';panel.append(note)}
   artists.append(panel)
 }
 }
 if(artistPanel){artistPanel.ontoggle=()=>{if(artistPanel.open)renderArtists()};if(artistPanel.open)renderArtists()}
 else renderArtists()
}
