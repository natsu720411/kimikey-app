// Aggregate signals only; no inferred ranges or personal search terms.
export function pageSignals(songs,feed,ga) {
 const byPath=new Map(),result=new Map();
 for(const s of songs){const slug=String(s.title).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');const p='/songs/'+(slug?slug+'-':'song-')+s.id+'/';byPath.set(p,byPath.has(p)?null:s.artist+'\0'+s.title);}
 const put=(p,k,v)=>{if(typeof p!=='string')return;const local=p.replace(/^https:\/\/kimikey-app\.vercel\.app(?=\/)/,'');const id=byPath.get(local);if(!id||!Number.isSafeInteger(v)||v<=0)return;const a=result.get(id)||{gscImpressions:0,ga4Requests:0};a[k]=Math.max(a[k],v);result.set(id,a);};
 if(feed?.dataSource==='Google Search Console official API; NOT manually estimated')for(const r of feed.opportunities||[])if(r.kind==='page'&&Array.isArray(r.keys))put(r.keys[0],'gscImpressions',r.impressions);
 if(ga?.dataSource==='Google Analytics Data API')for(const r of ga.rows||[])put(r.pagePath,'ga4Requests',r.eventCount);
 return result;
}
export function splitQueue(rows,size){
 if(!Array.isArray(rows)||!rows.length||rows.length>3000||!Number.isInteger(size)||size<1||size>100)throw Error('Expected 1–3000 rows and batch size 1–100');
 const seen=new Set();for(const r of rows){if(!r||typeof r.artist!=='string'||!r.artist.trim()||typeof r.title!=='string'||!r.title.trim())throw Error('Invalid song identity');const k=r.artist+'\0'+r.title;if(seen.has(k))throw Error('Duplicate song');seen.add(k);}
 const batches=[];for(let i=0;i<rows.length;i+=size)batches.push(rows.slice(i,i+size));return batches;
}
