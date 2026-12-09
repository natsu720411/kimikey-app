// Ranking only; never infer vocal ranges or permissions.
export function buildPriority(songs, verified, demand, chartRows, goal=5000) {
  const key=s=>s.artist+'\0'+s.title;
  const checked=new Set(verified.map(key));
  const chart=new Map();
  for (const row of chartRows) {
    if (!Number.isInteger(row.chartRank)||row.chartRank<1||row.chartRank>100||!(/^\d{4}-\d{2}-\d{2}$/).test(row.chartDate||'')||row.chartType!=='hot100'||!row.chartSource) continue;
    const previous=chart.get(key(row));
    if (!previous||row.chartDate>previous.chartDate||(row.chartDate===previous.chartDate&&row.chartRank<previous.chartRank)) chart.set(key(row),row);
  }
  const seen=new Set();
  const pending=songs.filter(s=>!checked.has(key(s))&&!seen.has(key(s))&&seen.add(key(s))).map(s=>{
    const requests=demand.get(key(s))||0, c=chart.get(key(s));
    return {artist:s.artist,title:s.title,requests,chartRank:c?.chartRank??null,chartDate:c?.chartDate??null,chartSource:c?.chartSource??null,priorityReason:requests>0?'song-requests':c?'historical-chart':'no-demand-data'};
  });
  pending.sort((a,b)=>b.requests-a.requests||Number(b.chartRank!==null)-Number(a.chartRank!==null)||(b.chartDate||'').localeCompare(a.chartDate||'')||(a.chartRank??Infinity)-(b.chartRank??Infinity)||a.artist.localeCompare(b.artist,'ja')||a.title.localeCompare(b.title,'ja'));
  return {verified:checked.size,missing:pending.length,target:Math.max(0,goal-checked.size),rows:pending.slice(0,Math.max(0,goal-checked.size))};
}
