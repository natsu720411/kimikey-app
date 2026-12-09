import fs from 'node:fs/promises';
import {SONGS} from '../src/songs-ui.js';
import {VERIFIED_RANGE_ALL} from '../src/songs-verified-all.js';
const out=process.argv[2];if(!out)throw Error('Usage: npm run audio:priority -- private-manifest.json');
const key=s=>s.artist+'\u0000'+s.title,verified=new Set(VERIFIED_RANGE_ALL.map(key));
const pending=SONGS.filter(s=>!verified.has(key(s)));
let demand=new Map();try{const csv=await fs.readFile('reports/range-demand.csv','utf8');const split=l=>Array.from(l.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g),m=>(m[1]??m[2]).replaceAll('""','"'));const lines=csv.replace(/^\uFEFF/,'').split(/\r?\n/);const header=split(lines.shift()),a=header.indexOf('artist'),t=header.indexOf('title'),r=header.indexOf('requests');if(Math.min(a,t,r)>=0)for(const l of lines){if(!l)continue;const cells=split(l),v=Number(cells[r]);if(Number.isFinite(v)&&v>=0){const k=key({artist:cells[a],title:cells[t]});demand.set(k,(demand.get(k)||0)+v);}}}catch(e){if(e.code!=='ENOENT')throw e;}
pending.sort((a,b)=>(demand.get(key(b))||0)-(demand.get(key(a))||0)||a.artist.localeCompare(b.artist,'ja')||a.title.localeCompare(b.title,'ja'));
const target=Math.max(0,5000-verified.size),rows=pending.slice(0,target).map(s=>({artist:s.artist,title:s.title,requests:demand.get(key(s))||0,file:'',sourceId:'',rightsBasis:'',rightsConfirmed:false,originalKey:false,fullSong:false,isolatedVocal:false}));
await fs.writeFile(out,JSON.stringify(rows,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify({verified:verified.size,missing:pending.length,target,manifest:rows.length}));
