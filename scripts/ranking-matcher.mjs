// Strict source matching: never attach a chart position to an unrelated cover or same-title song.
export function normalizeChartText(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[！!]/g, '!')
    .replace(/[～〜]/g, '〜')
    .replace(/[\s・･、。，.()（）「」『』［］\[\]"']/g, '')
}
export function matchChartEntry(raw, source, rank, catalog) {
  if (!['DAM','JOYSOUND'].includes(source) || !Number.isInteger(rank) || rank < 1 || rank > 100) return null
  const text=normalizeChartText(raw)
  if (!text || !Array.isArray(catalog)) return null
  const matched=catalog.filter(song => {
    const title=normalizeChartText(song.title)
    const artist=normalizeChartText(song.artist)
    return title.length >= 2 && artist.length >= 2 && text.includes(title+artist)
  })
  if (matched.length !== 1) return null
  return { title:matched[0].title,artist:matched[0].artist,source,rank }
}
export function findExactSong(title,artist,catalog) {
  const normalizedTitle=normalizeChartText(title)
  const normalizedArtist=normalizeChartText(artist)
  const hits=catalog.filter(s=>normalizeChartText(s.title)===normalizedTitle && normalizeChartText(s.artist)===normalizedArtist)
  return hits.length===1 ? hits[0] : null
}
