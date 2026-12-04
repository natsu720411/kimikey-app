// Local-only karaoke setlist: no login, remote writes or song catalog mutations.
export const SETLIST_KEY = 'kimikey-setlist-v1'
export const SETLIST_LIMIT = 40
function safeIds(input) {
  if (!Array.isArray(input)) return []
  return [...new Set(input.filter(x => typeof x === 'string' && x.includes('\u0000') && x.length <= 300))]
    .slice(0, SETLIST_LIMIT)
}
export function loadSetlist(storage = globalThis.localStorage) {
  try { return safeIds(JSON.parse(storage.getItem(SETLIST_KEY) || '[]')) }
  catch { return [] }
}
export function writeSetlist(ids, storage = globalThis.localStorage) {
  try {
    storage.setItem(SETLIST_KEY, JSON.stringify(safeIds(ids)))
    return true
  } catch { return false }
}
export function addSetlistSong(id, storage = globalThis.localStorage) {
  if (typeof id !== 'string' || !id.includes('\u0000')) return false
  const current = loadSetlist(storage)
  if (current.includes(id)) return true
  if (current.length >= SETLIST_LIMIT) return false
  return writeSetlist([...current,id],storage)
}
export function removeSetlistSong(id, storage = globalThis.localStorage) {
  return writeSetlist(loadSetlist(storage).filter(x=>x!==id),storage)
}
export function moveSetlistSong(id, direction, storage = globalThis.localStorage) {
  if (![-1,1].includes(direction)) return false
  const list=loadSetlist(storage),from=list.indexOf(id),to=from+direction
  if (from<0||to<0||to>=list.length) return false
  ;[list[from],list[to]]=[list[to],list[from]]
  return writeSetlist(list,storage)
}
export function exportSetlistCsv(ids, getSong, notes={}) {
  const csv=v=>'"'+String(v??'').replace(/^[=+\-@]/,m=>"'"+m).replaceAll('"','""')+'"'
  const rows=[['順番','曲名','アーティスト','感想','キー']]
  ids.forEach((id,i)=>{
    const song=getSong(id)
    if(!song)return
    const note=notes[id]
    rows.push([i+1,song.title,song.artist,note?.status??'',note?.keyShift??''])
  })
  return '\uFEFF'+rows.map(row=>row.map(csv).join(',')).join('\r\n')+'\r\n'
}
