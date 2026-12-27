// Shared by the static generator, generated page and regression tests.
export function fitsRange(low,high,floor,ceiling,shift){
 return low+shift>=floor && high+shift<=ceiling
}

export function normalizeQuery(text){
 return text.normalize('NFKC').toLowerCase().replace(/\s+/g,'')
}
function mount(){
 const form=document.querySelector('#voice-filter')
 const result=document.querySelector('#fit-summary')
 const links=[...document.querySelectorAll('#pitch-groups a[data-min]')]
 const groups=[...document.querySelectorAll('#pitch-groups details')]
 const names=links.map(a=>normalizeQuery(a.textContent))
 function update(){
  const query=normalizeQuery(form.elements.keyword.value)
  const min=Number(form.elements.floor.value),max=Number(form.elements.ceiling.value)
  const shift=Number(form.elements.shift.value)
  let count=0
  for(const [i,a] of links.entries()){
   a.hidden=!names[i].includes(query)||!fitsRange(+a.dataset.min,+a.dataset.max,min,max,shift)
   if(!a.hidden) count++
  }
  for(const group of groups){
   const n=group.querySelectorAll('a:not([hidden])').length
   group.hidden=!n
   group.querySelector('summary').textContent=group.dataset.label+'（'+n+'曲）'
  }
  result.textContent=min>max?'最低音を最高音以下にしてください。':count?count+'曲が範囲内です。曲名の横は原曲の音域です。':'該当曲がありません。曲名・歌手名や音域を変えてください。'
 }
 form.elements.keyword.addEventListener('input',update)
 form.addEventListener('change',update)
 form.addEventListener('reset',()=>queueMicrotask(update))
 form.hidden=false
 update()
}

export function filterHtml(songs,label){
 const low=Math.min(...songs.map(s=>s.minMidi)),high=Math.max(...songs.map(s=>s.maxMidi))
 const options=(selected)=>Array.from({length:high-low+1},(_,i)=>'<option value="'+(low+i)+'"'+(low+i===selected?' selected':'')+'>'+label(low+i)+'</option>').join('')
 const shifts=Array.from({length:13},(_,i)=>'<option value="'+(i-6)+'"'+(i===6?' selected':'')+'>'+(i===6?'原曲':i>6?'+'+(i-6):i-6)+'</option>').join('')
 return '<form hidden id="voice-filter"><h3>自分の音域に収まる曲を探す</h3><p>無理なく出せる最低音と最高音を選び、キーを変えて比較できます。絞り込みは下の最高音別一覧に適用されます。</p>'+
 '<label>曲名・歌手名 <input name="keyword" type="search" style="max-width:100%;font-size:16px;min-height:44px;box-sizing:border-box"></label> <label>最低音 <select name="floor">'+options(low)+'</select></label> <label>最高音 <select name="ceiling">'+options(high)+'</select></label> <label>キー <select name="shift">'+shifts+'</select></label> <button type="reset">条件を戻す</button><p role="status" id="fit-summary"></p></form>'
}
export const filterScript='<script type="module">'+normalizeQuery.toString()+'\n'+fitsRange.toString()+'\n('+mount.toString()+')()</script>'
