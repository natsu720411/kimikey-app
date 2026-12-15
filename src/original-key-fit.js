export function validRange(low,high){return Number.isInteger(low)&&Number.isInteger(high)&&low>=0&&high<=127&&low<=high}

export function originalKeyMatches(songs,range){
 if(!validRange(range?.low,range?.high))return [];
 const seen=new Set(),result=[];
 for(const song of songs){if(song.rangeVerified!==true||!/^https:\/\//.test(song.rangeSource??'')||!validRange(song.minMidi,song.maxMidi)||song.minMidi<range.low||song.maxMidi>range.high)continue;
 const id=song.artist+'\0'+song.title;if(seen.has(id))continue;seen.add(id);
 const lower=song.minMidi-range.low,upper=range.high-song.maxMidi;
 result.push({song,lower,upper,margin:Math.min(lower,upper),centerDistance:Math.abs(song.minMidi+song.maxMidi-range.low-range.high)});
 }
 return result.sort((a,b)=>b.margin-a.margin||a.centerDistance-b.centerDistance||a.song.title.localeCompare(b.song.title,'ja')||a.song.artist.localeCompare(b.song.artist,'ja'));
}

export function artistMatches(songs,range,minSongs=5){
 if(!validRange(range?.low,range?.high))return [];
 const byArtist=new Map(),seen=new Set();
 for(const song of songs){
 if(song.rangeVerified!==true||!/^https:\/\//.test(song.rangeSource??'')||!validRange(song.minMidi,song.maxMidi)||!song.artist)continue;
 const id=song.artist+'\0'+song.title;if(seen.has(id))continue;seen.add(id);
 if(!byArtist.has(song.artist))byArtist.set(song.artist,{artist:song.artist,total:0,fit:0,songs:[],distance:0});
 const group=byArtist.get(song.artist);group.total++;
 group.distance+=Math.abs(song.minMidi-range.low)+Math.abs(song.maxMidi-range.high);
 if(song.minMidi>=range.low&&song.maxMidi<=range.high){group.fit++;group.songs.push(song);}
 }
 return [...byArtist.values()].filter(g=>g.total>=minSongs&&g.fit>0).map(g=>({...g,ratio:g.fit/g.total,meanDistance:g.distance/g.total,songs:originalKeyMatches(g.songs,range).map(x=>x.song)})).sort((a,b)=>b.ratio-a.ratio||b.fit-a.fit||a.meanDistance-b.meanDistance||a.artist.localeCompare(b.artist,'ja'));
}

export function compareRanges(a,b){
 if(!validRange(a?.low,a?.high)||!validRange(b?.low,b?.high))return null;
 const low=Math.max(a.low,b.low),high=Math.min(a.high,b.high);
 return {overlap:low<=high?{low,high}:null,sharedNotes:Math.max(0,high-low+1),firstWidth:a.high-a.low,secondWidth:b.high-b.low};
}
