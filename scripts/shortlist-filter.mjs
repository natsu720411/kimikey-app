// Shared by the static generator, generated page and regression tests.
export function fitsRange(low,high,floor,ceiling,shift){
 return low+shift>=floor && high+shift<=ceiling
}

// Choose the closest feasible key to the original, including both range endpoints.
export function nearestKey(low,high,floor,ceiling){
 const start=Math.max(-6,floor-low),end=Math.min(6,ceiling-high)
 return start>end?null:Math.max(start,Math.min(0,end))
}

export function suggestedShift(low,high,floor,ceiling,chest,limit,fixed){
 if(limit!=null&&!Number.isFinite(chest))return null
 const cap=limit==null?ceiling:Math.min(ceiling,high+limit-chest)
 const shift=fixed??nearestKey(low,high,floor,cap)
 return shift!=null&&fitsRange(low,high,floor,cap,shift)?shift:null
}

export function normalizeQuery(text){
 return text.normalize('NFKC').toLowerCase().replace(/\s+/g,'').replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96)).replace(/〜/g,'~').replace(/[’‘]/g,"'")
}
function mount(){
 const form=document.querySelector('#voice-filter')
 const result=document.querySelector('#fit-summary')
 const links=[...document.querySelectorAll('#pitch-groups a[data-min]')]
 const groups=[...document.querySelectorAll('#pitch-groups details')]
 if(typeof location!=='undefined'){
  const artist=new URLSearchParams(location.search).get('artist')
  if(artist)form.elements.keyword.value=artist.slice(0,120)
 }
 const label=n=>form.elements.floor.options[n-Number(form.elements.floor.options[0].value)].text
 const notes=links.map(a=>a.querySelector?.('small'))
 const original=notes.map(n=>n?.textContent)
 let previousSearch=false
 const names=links.map(a=>normalizeQuery(a.firstChild.textContent))
 form.addEventListener('submit',e=>{e.preventDefault();update()})
 function update(){
  const query=form.elements.keyword.value.trim().split(/\s+/).map(normalizeQuery).filter(Boolean)
  const min=Number(form.elements.floor.value),max=Number(form.elements.ceiling.value)
  const auto=form.elements.shift.value==='auto'
  const shift=Number(form.elements.shift.value)
  const register=form.elements.register?.value
  const value=form.elements.chestLimit?.value
  const limit=value?Number(value):null
  let count=0
  for(const [i,a] of links.entries()){
   const low=+a.dataset.min,high=+a.dataset.max
   const chest=Number(a.dataset.chest)
   const key=suggestedShift(low,high,min,max,chest,limit,auto?null:shift)
   const hidden=key===null||!!(register&&!(register in a.dataset))||!query.every(word=>names[i].includes(word))
   if(a.hidden!==hidden)a.hidden=hidden
   if(!a.hidden&&notes[i]){
    const range=key?(key>0?'+':'')+key+' → '+label(low+key)+'〜'+label(high+key):'原曲 '+original[i]
    const text=range+(limit==null?'':' ／ 地声最高音 '+label(chest+key))
    if(notes[i].textContent!==text)notes[i].textContent=text
   }
   if(!a.hidden) count++
  }
  for(const group of groups){
   const n=group.querySelectorAll('a:not([hidden])').length
   group.hidden=!n
   if(query.length||limit!=null||register) group.open=n>0&&count<=20
   else if(!query.length && previousSearch) group.open=false
   group.querySelector('summary').textContent=group.dataset.label+'（'+n+'曲）'
  }
  previousSearch=!!(query.length||limit!=null||register)
  result.textContent=min>max?'最低音を最高音以下にしてください。':count?count+'曲が範囲内です。見出しは原曲の最高音、曲名の横は選択後の音域です。':'該当曲がありません。曲名・歌手名や音域を変えてください。'
 }
 form.elements.keyword.addEventListener('input',update)
 form.addEventListener('change',update)
 form.addEventListener('reset',()=>setTimeout(update,0))
 form.hidden=false
 update()
}

export function filterHtml(songs,label){
 const low=Math.min(...songs.map(s=>s.minMidi))-6,high=Math.max(...songs.map(s=>s.maxMidi))+6
 const options=(selected)=>Array.from({length:high-low+1},(_,i)=>'<option value="'+(low+i)+'"'+(low+i===selected?' selected':'')+'>'+label(low+i)+'</option>').join('')
 const shifts=Array.from({length:13},(_,i)=>'<option value="'+(i-6)+'"'+(i===6?' selected':'')+'>'+(i===6?'原曲':i>6?'+'+(i-6):i-6)+'</option>').join('')
 return '<form hidden id="voice-filter"><h3>自分の音域に収まる曲を探す</h3><p>無理なく出せる最低音と最高音を選び、「自動」で曲ごとに原曲に最も近いキー（−6〜＋6）を表示します。地声上限を選ぶと、地声最高音が確認でき、移調後も上限以内の曲だけが残ります。曲名と歌手名はスペースで区切れます。「最高音の記載」は出典にその情報がある曲を探す条件です。キー計算には通常の音域を使います。検索結果が20曲以内なら最高音別の一覧が開きます。</p>'+
 '<label>曲名・歌手名 <input name="keyword" type="search" enterkeyhint="search" style="width:100%;max-width:100%;font-size:16px;min-height:44px;box-sizing:border-box"></label> <label>最低音 <select name="floor">'+options(low)+'</select></label> <label>最高音 <select name="ceiling">'+options(high)+'</select></label> <label>キー <select name="shift"><option value="auto">自動</option>'+shifts+'</select></label> <label>地声上限 <select name="chestLimit"><option value="" selected>指定なし</option>'+options(null)+'</select></label> <label>最高音の記載 <select name="register"><option value="">すべて</option><option value="chest">地声あり</option><option value="falsetto">裏声あり</option><option value="adlib">フェイク最高音あり</option><option value="example">フェイク使用例のみ</option></select></label> <button type="reset">条件を戻す</button><p role="status" id="fit-summary"></p></form>'
}
export const filterScript='<script type="module">'+normalizeQuery.toString()+'\n'+suggestedShift.toString()+'\n'+nearestKey.toString()+'\n'+fitsRange.toString()+'\n('+mount.toString()+')()</script>'
