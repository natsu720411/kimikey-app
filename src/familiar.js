import {noteLabel} from './range-registers.js'
import {loadKaraokeNotes,saveKaraokeNote} from './karaoke-notes.js'
import {addSetlistSong} from './setlist.js'
const id=s=>s.artist+'\0'+s.title
const label=s=>s.title+' ｜ '+s.artist
const sign=k=>k>0?'+'+k:k===0?'原キー':String(k)
const norm=s=>s.normalize('NFKC').toLowerCase().replace(/\s/g,'')
export function estimate(entries){
 const good=entries.filter(e=>e.status==='歌えた')
 if(!good.length)return null
 const lo=Math.min(...good.map(e=>e.song.minMidi+e.keyShift))
 const hi=Math.max(...good.map(e=>e.song.maxMidi+e.keyShift))
 const conflict=entries.some(e=>e.status==='高かった'&&e.song.maxMidi+e.keyShift<=hi||e.status==='低かった'&&e.song.minMidi+e.keyShift>=lo)
 return {lo,hi,conflict,count:good.length}
}
export function evaluate(song,range,original=false){
 const low=Math.max(0,range.lo-song.minMidi),high=Math.max(0,song.maxMidi-range.hi)
 const key=original?0:Math.max(-6,Math.min(6,low-high))
 const miss=Math.max(0,range.lo-song.minMidi-key)+Math.max(0,song.maxMidi+key-range.hi)
 return {song,key,low,high,miss,score:Math.max(0,100-10*miss-3*Math.abs(key))}
}
export function mount(root,songs,refresh,openSong,track){
 const catalog=songs.filter(s=>s.rangeVerified===true&&Number.isFinite(s.minMidi)&&Number.isFinite(s.maxMidi))
 const indexed=catalog.map(song=>[norm(song.title+song.artist),song])
 const byId=new Map(catalog.map(s=>[id(s),s]))
 const el=(parent,tag,text,cls)=>{
  const node=document.createElement(tag)
  if(text!==undefined)node.textContent=text
  if(cls)node.className=cls
  parent.append(node)
  return node
 }
 function action(parent,text,fn){
  const b=el(parent,'button',text); b.type='button'; b.onclick=fn; return b
 }
 function select(parent,name,values){
  const l=el(parent,'label',name),s=el(l,'select')
  for(const [v,t] of values)s.add(new Option(t,v))
  return s
 }
 const app=el(root,'div',undefined,'ff')
 el(app,'style','#familiar .ff{display:grid;gap:12px;min-width:0;overflow-wrap:anywhere;text-align:left}#familiar .ff>*{min-width:0;margin:0}#familiar .ff article{padding:14px;background:#f3f6ff;color:#1a294d;border-radius:16px;margin:8px 0}#familiar .ff :is(input:not([type=checkbox]),select,button){min-height:44px;max-width:100%;box-sizing:border-box;border:1px solid #bdc8ea;border-radius:12px;padding:8px;font:inherit;background:white;color:#244698;white-space:normal;margin:3px}#familiar .ff button{cursor:pointer}#familiar .ff .primary{background:#3449bb;color:white}#familiar .ff meter{width:100%;display:block}#familiar .ff label{display:inline-block}#familiar .ff p{line-height:1.6;margin:6px 0}@media(max-width:600px){#familiar .ff input[type=search],#familiar .ff button{width:100%;margin:4px 0;font-size:16px}#familiar .ff label{display:flex;gap:8px;align-items:center;min-height:44px}#familiar .ff select{flex:1;min-width:0;font-size:16px}#familiar .ff input[type=checkbox]{width:20px;height:20px}}')
 el(app,'p','いつものキーで最後まで歌えた曲を選びます。音域確認済みの曲が対象です。')
 const input=el(app,'input');input.type='search';input.placeholder='曲名・歌手名を入力';input.setAttribute('aria-label','普段歌う曲を検索')
 const matches=el(app,'div'),chosen=el(app,'strong','曲を選んでください')
 const controls=el(app,'div')
 const who=select(controls,'歌った人',[['me','自分'],['friend','友達（今回のみ）']])
 const shift=select(controls,'キー',Array.from({length:13},(_,i)=>[i-6,sign(i-6)]));shift.value='0'
 const status=select(controls,'感想',['歌えた','高かった','低かった'].map(v=>[v,v]))
 const people={me:new Map(),friend:new Map()}
 let selected=null,limit=8
 const add=action(app,'診断に追加',()=>{
  if(!selected)return
  people[who.value].set(id(selected),{song:selected,status:status.value,keyShift:+shift.value})
  selected=null;input.value='';chosen.textContent='続けて別の曲も選べます';add.disabled=true
  shift.value='0';status.selectedIndex=0;render();track('familiar_add')
 })
 add.className='primary';add.disabled=true
 input.oninput=()=>{
  matches.replaceChildren();selected=null;add.disabled=true;chosen.textContent='候補から選んでください'
  const q=norm(input.value)
  if(!q)return
  for(const [name,s] of indexed){
   if(!name.includes(q))continue
   if(matches.childElementCount>=7)break
   action(matches,label(s),()=>{selected=s;chosen.textContent=label(s);input.value=s.title;matches.replaceChildren();add.disabled=false})
  }
  if(!matches.childElementCount)matches.textContent='音域確認済みの候補がありません。曲名の一部でお試しください。'
 }
 const msg=el(app,'div');msg.role='status'
 action(app,'自分の保存済みカラオケ記録を読み込む',()=>{
  let count=0
  for(const [k,n] of Object.entries(loadKaraokeNotes())){
   if(byId.has(k)&&n.status!=='練習中'&&!people.me.has(k)){people.me.set(k,{song:byId.get(k),...n});count++}
  }
  render();msg.textContent=count+'件を追加しました'
 })
 const entries=el(app,'div')
 const opts=el(app,'div')
 const check=(name,checked=false)=>{
  const l=el(opts,'label'),c=el(l,'input');c.type='checkbox';c.checked=checked;l.append(name);c.onchange=()=>{limit=8;render()};return c
 }
 const original=check('原キーのみ'),both=check('友達と同じキーで歌う'),hide=check('評価済みを除く',true)
 const out=el(app,'div')
 const announcement=el(app,'span');announcement.role='status';announcement.style.cssText='position:absolute;width:1px;height:1px;overflow:hidden'
 function render(){
  entries.replaceChildren();out.replaceChildren();msg.textContent='';announcement.textContent=''
  for(const [person,map] of Object.entries(people)){
   for(const [k,e] of map){
    const line=el(entries,'article',(person==='me'?'自分':'友達')+'・'+label(e.song)+' ／ '+sign(e.keyShift)+'・'+e.status)
    action(line,'外す',()=>{map.delete(k);render()})
    if(person==='me')action(line,'記録に保存',()=>{const ok=saveKaraokeNote(k,e.status,e.keyShift);if(ok){refresh();document.dispatchEvent(new Event('kimikey:karaoke-note-changed'))}msg.textContent=ok?'この曲の記録を保存しました':'保存できませんでした'})
   }
  }
  const a=estimate([...people.me.values()]),b=estimate([...people.friend.values()])
  if(!a||both.checked&&!b){out.textContent=(!a?'自分':'友達')+'の「歌えた」を1曲以上追加してください。';return}
  const lo=both.checked?Math.max(a.lo,b.lo):a.lo,hi=both.checked?Math.min(a.hi,b.hi):a.hi
  if(lo>=hi){out.textContent='共通の音域が足りません。別の曲も試してください。';return}
  const note=n=>noteLabel(n)??('MIDI '+n)
  el(out,'h3',(both.checked?'ふたりの共通範囲':'歌えた範囲の目安')+' '+note(lo)+' 〜 '+note(hi))
  el(out,'p','原曲と同じオクターブで全音を歌ったと仮定した推定です。裏声も含み、実測値は変わりません。')
  if(a.conflict||both.checked&&b.conflict)el(out,'p','範囲内でも難しかった記録があります。キーやオクターブを確認してください。')
  const tried=[...people.me.values(),...(both.checked?people.friend.values():[])]
  const candidates=catalog.filter(s=>!hide.checked||!people.me.has(id(s))&&(!both.checked||!people.friend.has(id(s))))
  const list=candidates.map(s=>{
   const fit=evaluate(s,{lo,hi},original.checked)
   const risk=tried.some(e=>e.status==='高かった'&&s.maxMidi+fit.key>=e.song.maxMidi+e.keyShift||e.status==='低かった'&&s.minMidi+fit.key<=e.song.minMidi+e.keyShift)
   return {...fit,risk,score:Math.max(0,fit.score-(risk?15:0))}
  }).filter(f=>!f.miss||!original.checked&&!both.checked).sort((x,y)=>y.score-x.score||x.miss-y.miss)
  const artists=new Map()
  for(const f of list)if(!f.high&&!f.low&&!f.risk)artists.set(f.song.artist,(artists.get(f.song.artist)||0)+1)
  announcement.textContent='診断結果 '+note(lo)+'から'+note(hi)+'、候補'+list.length+'曲'
  el(out,'strong','原キーで範囲内 '+list.filter(f=>!f.high&&!f.low).length+'曲')
  if(artists.size)el(out,'p','原キー候補が多い歌手（要注意曲を除く） '+[...artists].sort((a,b)=>b[1]-a[1]).slice(0,5).map(([name,n])=>name+' '+n+'曲').join(' ／ '))
  el(out,'p','相性は100点からキー変更1半音で3点、変更後の範囲外1半音で10点、苦手な高さ・低さで15点を引いた目安です。')
  for(const f of list.slice(0,limit)){
   const s=f.song,card=el(out,'article')
   el(card,'strong',label(s)+' ／ '+f.score+'点')
   const m=el(card,'meter');m.max=100;m.value=f.score;m.setAttribute('aria-label','音域相性')
   el(card,'p','原曲 '+s.lowLabel+'〜'+s.highLabel+' ・ '+([f.high?'高音が'+f.high+'半音上':'',f.low?'低音が'+f.low+'半音下':''].filter(Boolean).join('、')||'範囲内'))
   el(card,'p',(f.miss?'参考 ':'おすすめ ')+sign(f.key)+' → '+note(s.minMidi+f.key)+'〜'+note(s.maxMidi+f.key)+(f.miss?'（範囲外 '+f.miss+'半音）':'')+(f.risk?' ・ 苦手な音域に注意':''))
   action(card,'曲の詳細',()=>openSong(s))
   action(card,'セットリストに追加',ev=>{const ok=addSetlistSong(id(s));if(ok)refresh();ev.currentTarget.textContent=ok?'追加済み':'追加できません'})
  }
  if(!list.length)el(out,'p','条件に合う曲がありません。条件を緩めるか、歌えた曲を追加してください。')
  if(list.length>limit)action(out,'もっと見る',()=>{limit+=8;render()})
 }
 render()
}
