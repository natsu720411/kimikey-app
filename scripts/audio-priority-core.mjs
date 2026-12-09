// Ranking only; never infer vocal ranges or permissions.
export function buildPriority(songs, verified, demand, chartRows, goal=5000, signals=new Map()) {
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
    const requests=demand.get(key(s))||0, c=chart.get(key(s)), signal=signals.get(key(s))||{};
    return {artist:s.artist,title:s.title,requests,ga4Requests:signal.ga4Requests||0,gscImpressions:signal.gscImpressions||0,chartRank:c?.chartRank??null,chartDate:c?.chartDate??null,chartSource:c?.chartSource??null,priorityReason:requests>0?'song-requests':signal.ga4Requests>0?'ga4-song-page-requests':signal.gscImpressions>0?'gsc-song-page-impressions':c?'historical-chart':'no-demand-data'};
  });
  pending.sort((a,b)=>b.requests-a.requests||b.ga4Requests-a.ga4Requests||b.gscImpressions-a.gscImpressions||Number(b.chartRank!==null)-Number(a.chartRank!==null)||(b.chartDate||'').localeCompare(a.chartDate||'')||(a.chartRank??Infinity)-(b.chartRank??Infinity)||a.artist.localeCompare(b.artist,'ja')||a.title.localeCompare(b.title,'ja'));
  return {verified:checked.size,missing:pending.length,target:Math.max(0,goal-checked.size),rows:pending.slice(0,Math.max(0,goal-checked.size))};
}
