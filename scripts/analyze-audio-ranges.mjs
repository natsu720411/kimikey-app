import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {SONGS} from '../src/songs-ui.js';
import {parseWav,analyzeVocal,makeDraft} from '../public/audio-range-lab/core.js';
const [manifestPath,outPath]=process.argv.slice(2);
if(!manifestPath||!outPath)throw Error('Usage: npm run analyze:audio -- manifest.json drafts.json');
const manifest=JSON.parse(await fs.readFile(manifestPath,'utf8'));
if(!Array.isArray(manifest)||!manifest.length||manifest.length>1000)throw Error('Manifest must contain 1–1000 entries');
const key=s=>s.artist+'\u0000'+s.title;
const catalog=new Map(SONGS.map(s=>[key(s),s]));
const seen=new Set(),drafts=[],skipped=[];
for(const row of manifest){try{makeDraft(row,{});const k=key({artist:row.artist.trim(),title:row.title.trim()});if(seen.has(k))throw Error('duplicate manifest entry');seen.add(k);if(!catalog.has(k))throw Error('not an exact catalog match');if(catalog.get(k).rangeVerified===true)throw Error('already has a confirmed range');if(typeof row.file!=='string'||!row.file.toLowerCase().endsWith('.wav'))throw Error('local WAV file required');const p=path.resolve(path.dirname(manifestPath),row.file);const stat=await fs.stat(p);if(!stat.isFile()||stat.size>150*1024*1024)throw Error('file too large or not a file');const bytes=await fs.readFile(p);const {samples,sampleRate}=parseWav(bytes);const result=makeDraft(row,analyzeVocal(samples,sampleRate));drafts.push({...result,audioSha256:createHash('sha256').update(bytes).digest('hex')});}catch(e){skipped.push({artist:row?.artist||'',title:row?.title||'',reason:String(e.message||e)});}}
await fs.writeFile(outPath,JSON.stringify({schemaVersion:1,drafts,skipped},null,2)+'\n',{flag:'wx'});console.log(JSON.stringify({drafts:drafts.length,needsReview:drafts.filter(d=>d.status==='needs-review').length,skipped:skipped.length,output:outPath}));
