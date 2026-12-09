import fs from 'node:fs/promises';
import {SONGS} from '../src/songs-ui.js';
import {VERIFIED_RANGE_ALL} from '../src/songs-verified-all.js';
import {searchUrl,classifyCandidate} from '../public/audio-range-lab/video-lookup.js';
const [manifestPath,outPath,mode,channelsPath]=process.argv.slice(2);
if(!manifestPath||!outPath||(mode&&mode!=='--api')||(channelsPath&&mode!=='--api'))throw Error('Usage: npm run audio:youtube -- priority.json lookup.json [--api [channels.json]]');
const manifest=JSON.parse(await fs.readFile(manifestPath,'utf8'));if(!Array.isArray(manifest)||!manifest.length||manifest.length>1000)throw Error('Expected 1–1000 rows');
const key=s=>s.artist+'\u0000'+s.title,catalog=new Set(SONGS.map(key)),verified=new Set(VERIFIED_RANGE_ALL.map(key)),seen=new Set();
const songs=manifest.filter(s=>s&&typeof s.artist==='string'&&typeof s.title==='string'&&catalog.has(key(s))&&!verified.has(key(s))&&!seen.has(key(s))&&seen.add(key(s)));
const rows=songs.map(s=>({artist:s.artist,title:s.title,searchUrl:searchUrl(s.artist,s.title),candidates:[],status:'search-link-only',rightsConfirmed:false}));
if(mode==='--api'){
 const apiKey=process.env.YOUTUBE_API_KEY;if(!apiKey)throw Error('Set YOUTUBE_API_KEY locally; do not put it in the repository');
 const channels=channelsPath?JSON.parse(await fs.readFile(channelsPath,'utf8')):{};
 const limit=Math.min(100,Math.max(1,Number(process.env.YOUTUBE_SEARCH_LIMIT)||50));
 for(const row of rows.slice(0,limit)){
  const params=new URLSearchParams({part:'snippet',type:'video',maxResults:'5',q:row.artist+' '+row.title+' official MV',key:apiKey,relevanceLanguage:'ja'});
  try{const response=await fetch('https://www.googleapis.com/youtube/v3/search?'+params,{signal:AbortSignal.timeout(15000)});if(!response.ok){row.status='api-error-'+response.status;if(response.status===403||response.status===429)break;continue;}const result=await response.json();const allowed=Array.isArray(channels[row.artist])?channels[row.artist]:[];row.candidates=(result.items||[]).map(item=>classifyCandidate(row,item,allowed)).filter(Boolean);row.status='manual-review-required';}catch{row.status='api-request-failed';}
 }
}
await fs.writeFile(outPath,JSON.stringify({source:'YouTube search (metadata only)',createdAt:new Date().toISOString(),refreshOrDeleteBy:new Date(Date.now()+30*86400000).toISOString(),rows},null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({rows:rows.length,lookedUp:rows.filter(r=>r.status==='manual-review-required').length,searchOnly:rows.filter(r=>r.status==='search-link-only').length}));
