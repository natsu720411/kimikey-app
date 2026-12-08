const normalize=value=>String(value??'').normalize('NFKC').toLocaleLowerCase('ja').replace(/[\s\u3000・･()（）'’"“”\-‐‑–—]/g,'')
function httpsUrl(url,hosts){
  try{const u=new URL(url);return u.protocol==='https:'&&hosts.some(h=>u.hostname===h||u.hostname.endsWith('.'+h))?u.href:null}catch{return null}
}
// On-demand only: Apple metadata and promotional media must link back to the exact store track.
export async function lookupItunesTrack(song,request=fetch){
  const artist=String(song?.artist??'').trim(),title=String(song?.title??'').trim()
  if(!artist||!title||artist.length>150||title.length>150)return null
  const u=new URL('https://itunes.apple.com/search')
  u.searchParams.set('term',artist+' '+title)
  u.searchParams.set('media','music')
  u.searchParams.set('entity','song')
  u.searchParams.set('country','JP')
  u.searchParams.set('limit','15')
  const res=await request(u.href)
  if(!res.ok)throw Error('Apple曲情報を取得できませんでした')
  const json=await res.json()
  const found=Array.isArray(json.results)?json.results.filter(x=>
    x.kind==='song'&&normalize(x.trackName)===normalize(title)&&normalize(x.artistName)===normalize(artist)
  ):[]
  if(found.length!==1)return null
  const hit=found[0]
  const store=httpsUrl(hit.trackViewUrl,['apple.com','itunes.apple.com'])
  if(!store)return null
  return {
    trackViewUrl:store,
    artworkUrl:httpsUrl(hit.artworkUrl100,['mzstatic.com']),
    previewUrl:httpsUrl(hit.previewUrl,['apple.com','mzstatic.com']),
    title:hit.trackName,
    artist:hit.artistName,
  }
}
