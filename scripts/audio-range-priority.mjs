import fs from 'node:fs/promises';
import {SONGS} from '../src/songs-ui.js';
import {VERIFIED_RANGE_ALL} from '../src/songs-verified-all.js';
const out=process.argv[2];if(!out)throw Error('Usage: npm run audio:priority -- private-manifest.json');
import {TRENDING_SONGS_20261205} from '../src/songs-trending-20261205.js';
import {VERIFIED_CHART_CATALOG_20261208} from '../src/songs-chart-picks-20261208.js';
import {buildPriority} from './audio-priority-core.mjs';
const key=s=>s.artist+'\u0000'+s.title;
let demand=new Map();try{const csv=await fs.readFile('reports/range-demand.csv','utf8');const split=l=>Array.from(l.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g),m=>(m[1]??m[2]).replaceAll('""','"'));const lines=csv.replace(/^\uFEFF/,'').split(/\r?\n/);const header=split(lines.shift()),a=header.indexOf('artist'),t=header.indexOf('title'),r=header.indexOf('requests');if(Math.min(a,t,r)>=0)for(const l of lines){if(!l)continue;const cells=split(l),v=Number(cells[r]);if(Number.isFinite(v)&&v>=0){const k=key({artist:cells[a],title:cells[t]});demand.set(k,(demand.get(k)||0)+v);}}}catch(e){if(e.code!=='ENOENT')throw e;}
import {pageSignals} from './audio-workflow-core.mjs';
const optional=async p=>{try{return JSON.parse(await fs.readFile(p,'utf8'))}catch(e){if(e.code==='ENOENT')return null;throw e;}};
const signals=pageSignals(SONGS,await optional('reports/google-seo-opportunities.json'),await optional('reports/ga4-range-page-demand.json'));
const result=buildPriority(SONGS,VERIFIED_RANGE_ALL,demand,[...TRENDING_SONGS_20261205,...VERIFIED_CHART_CATALOG_20261208],5000,signals);
const rows=result.rows.map(s=>({...s,file:'',sourceId:'',rightsBasis:'',rightsConfirmed:false,originalKey:false,fullSong:false,isolatedVocal:false}));
await fs.writeFile(out,JSON.stringify(rows,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({verified:result.verified,missing:result.missing,target:result.target,manifest:rows.length,withRequests:rows.filter(s=>s.requests>0).length,withHistoricalChart:rows.filter(s=>s.chartRank!==null).length,withoutDemandData:rows.filter(s=>s.priorityReason==='no-demand-data').length}));
