export function practiceCandidates(songs,range,notes={},goal='balanced',limit=3){
 if(!Number.isInteger(range?.low)||!Number.isInteger(range?.high)||range.low<0||range.high>127||range.low>range.high||!['balanced','high','low'].includes(goal))return [];
 const result=[],seen=new Set(),validShift=s=>Number.isInteger(s)&&s>=-6&&s<=6;
 for(const song of songs){
  const {minMidi:low,maxMidi:high}=song;
  if(song.rangeVerified!==true||!/^https:\/\//.test(song.rangeSource??'')||!Number.isInteger(low)||!Number.isInteger(high)||low<0||high>127||low>high)continue;
  const id=song.artist+'\0'+song.title;if(seen.has(id))continue;seen.add(id);
  const n=notes[id];if(n?.status==='歌えた')continue;
  const desired=validShift(n?.keyShift)?Math.max(-6,Math.min(6,n.keyShift+(n.status==='高かった'?-1:n.status==='低かった'?1:0))):0;
  let best=null;
  for(let shift=-6;shift<=6;shift++){
   const lower=low+shift-range.low,upper=range.high-high-shift;if(lower<0||upper<0)continue;
   if(goal==='high'&&upper<2||goal==='low'&&lower<2)continue;
   // Prefer a one-step adjustment of a previously recorded difficult song, within the current range.
   const margin=goal==='high'?upper:goal==='low'?lower:Math.min(lower,upper);
   const score=(n?Math.abs(shift-desired)*20:Math.abs(shift)*2)-margin;
   if(!best||score<best.score||score===best.score&&Math.abs(shift)<Math.abs(best.shift))best={song,shift,lower,upper,score,recorded:Boolean(n),reason:n?.status??'未練習'};
  }
  if(best)result.push(best);
 }
 return result.sort((a,b)=>Number(b.recorded)-Number(a.recorded)||a.score-b.score||Math.abs(a.shift)-Math.abs(b.shift)||a.song.title.localeCompare(b.song.title,'ja')||a.song.artist.localeCompare(b.song.artist,'ja')).slice(0,Math.max(0,Math.min(20,limit)));
}
