// The 7-day challenge records check-ins locally; it does not measure or upload singing.
export const PRACTICE_CHALLENGE_KEY='kimikey-pitch-challenge-v1'
export const PRACTICE_STEPS=Object.freeze([
  {title:'Day 1：好きな音を1つ伸ばす',detail:'無理のない高さの音を選び、3秒間ゆっくり声を伸ばそう。'},
  {title:'Day 2：5秒間安定させる',detail:'昨日と同じくらいの高さで5秒間、音程を保ってみよう。'},
  {title:'Day 3：3つの音を上がる',detail:'出しやすい高さから3音だけ、少しずつ上に歌ってみよう。'},
  {title:'Day 4：3つの音を下がる',detail:'高くしすぎず、3音をゆっくり下がってみよう。'},
  {title:'Day 5：音を交互に切り替える',detail:'離れすぎない2音を交互に3回歌ってみよう。'},
  {title:'Day 6：ゆっくりメロディー',detail:'無理のない短いメロディーを、音程表示を見ながら歌おう。'},
  {title:'Day 7：初日と同じ音で確認',detail:'Day 1の音をもう一度3〜5秒伸ばして、安定感を比べよう。'},
])
export function localDateKey(date=new Date()) {
  if (!(date instanceof Date) || !Number.isFinite(date.getTime())) throw Error('Invalid date')
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-')
}
export function loadChallenge(storage=globalThis.localStorage) {
  try {
    const data=JSON.parse(storage.getItem(PRACTICE_CHALLENGE_KEY)||'[]')
    if (!Array.isArray(data)) return []
    return [...new Set(data.filter(x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)))].slice(0,7)
  } catch {return []}
}
export function canCompleteChallenge(entries=loadChallenge(),date=new Date()) {
  return entries.length<7 && !entries.includes(localDateKey(date))
}
export function completeChallengeDay({storage=globalThis.localStorage,date=new Date()}={}) {
  const data=loadChallenge(storage)
  if (!canCompleteChallenge(data,date)) return {saved:false,completed:data.length}
  try {
    storage.setItem(PRACTICE_CHALLENGE_KEY,JSON.stringify([...data,localDateKey(date)]))
    return {saved:true,completed:data.length+1}
  }catch {return {saved:false,completed:data.length}}
}
export function resetChallenge(storage=globalThis.localStorage) {
  try {storage.removeItem(PRACTICE_CHALLENGE_KEY);return true}
  catch {return false}
}
