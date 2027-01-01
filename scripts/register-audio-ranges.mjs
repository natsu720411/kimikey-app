import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {SONGS} from '../src/songs-ui.js';
import {VERIFIED_RANGE_ALL} from '../src/songs-verified-all.js';
import {VERIFIED_RANGE_BATCH_34} from '../src/songs-verified-batch-34.js';
import {parseWav,analyzeVocal,makeDraft} from '../public/audio-range-lab/core.js';
import {validateReview} from './audio-range-review.mjs';
const [manifestPath,outPath,mode]=process.argv.slice(2);
if(!manifestPath||!outPath||(mode&&mode!=='--apply'))throw Error('Usage: npm run register:audio -- reviewed.json review-report.json [--apply]');
const manifest=JSON.parse(await fs.readFile(manifestPath,'utf8'));
if(!Array.isArray(manifest)||!manifest.length||manifest.length>1000)throw Error('review manifest must contain 1–1000 records');
const key=s=>s.artist+'\u0000'+s.title, catalog=new Map(SONGS.map(s=>[key(s),s])),existing=new Set(VERIFIED_RANGE_ALL.map(key)),accepted=[],rejected=[];
for(const row of manifest){try{
 makeDraft(row,{});
 if(typeof row.file!=='string'||!row.file.toLowerCase().endsWith('.wav'))throw Error('local mono WAV required');
 const p=path.resolve(path.dirname(manifestPath),row.file),stat=await fs.stat(p);if(!stat.isFile()||stat.size>150*1024*1024)throw Error('invalid audio file');
 const bytes=await fs.readFile(p),{samples,sampleRate}=parseWav(bytes);
 const result={...makeDraft(row,analyzeVocal(samples,sampleRate)),audioSha256:createHash('sha256').update(bytes).digest('hex')};
 const approved=validateReview(row,result,catalog,existing);
 const id=createHash('sha256').update(key(approved)).digest('hex').slice(0,24);
 approved.rangeSource='https://kimikey-app.vercel.app/audio-range-lab/evidence/'+id+'/';
 accepted.push(approved);existing.add(key(approved));
 }catch(e){rejected.push({artist:row?.artist||'',title:row?.title||'',reason:String(e.message||e)});}
}
if(VERIFIED_RANGE_ALL.length+accepted.length>SONGS.length)throw Error('batch capacity exceeded');
await fs.writeFile(outPath,JSON.stringify({mode:mode?'apply-requested':'dry-run',accepted,rejected},null,2)+'\n',{flag:'wx'});
if(mode==='--apply'){
 if(rejected.length||!accepted.length)throw Error('Apply refused: all rows must pass and at least one accepted');
 const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),registry=path.join(root,'src/songs-verified-batch-34.js');
 const original=await fs.readFile(registry,'utf8');if(original.trim()!==('export const VERIFIED_RANGE_BATCH_34 = '+JSON.stringify(VERIFIED_RANGE_BATCH_34,null,2)).trim())throw Error('Unexpected registry format; no overwrite');
 const next=VERIFIED_RANGE_BATCH_34.concat(accepted),temp=registry+'.review-tmp';await fs.writeFile(temp,'export const VERIFIED_RANGE_BATCH_34 = '+JSON.stringify(next,null,2)+'\n',{flag:'wx'});
 if(await fs.readFile(registry,'utf8')!==original){await fs.unlink(temp);throw Error('Registry changed concurrently');}await fs.rename(temp,registry);
 console.log('Registry updated locally. Run npm run build and review the diff before committing.');
}
console.log(JSON.stringify({accepted:accepted.length,rejected:rejected.length,applied:mode==='--apply'&&rejected.length===0&&accepted.length>0}));
