// Local-only resume state. Nothing from saved song identities or notes is sent to analytics.
export function pickResumeSong(recentKeys, favorites, notes, songs) {
  const catalog = new Map((songs || []).map(song => [String(song.artist)+'\u0000'+String(song.title),song]))
  const fromRecents = (Array.isArray(recentKeys) ? recentKeys : []).find(id => catalog.has(id))
  const fromNotes = Object.entries(notes || {})
    .filter(([id,note]) => catalog.has(id) && note && typeof note === 'object')
    .sort((a,b) => (Number(b[1].updatedAt)||0)-(Number(a[1].updatedAt)||0))[0]?.[0]
  const fromFavorite = (Array.isArray(favorites) ? favorites : []).find(id => catalog.has(id))
  const identity = fromRecents || fromNotes || fromFavorite
  return identity ? {song:catalog.get(identity), note:notes?.[identity] ?? null, source:fromRecents?'recent':fromNotes?'saved':'favorite'} : null
}
