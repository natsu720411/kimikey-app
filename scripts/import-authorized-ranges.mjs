import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {SONGS} from '../src/songs-ui.js';
import {VERIFIED_RANGE_ALL} from '../src/songs-verified-all.js';
import {VERIFIED_RANGE_BATCH_34 as batch} from '../src/songs-verified-batch-34.js';
import {prepareImport} from './authorized-range-csv.mjs';
const [csv,authorization,report,mode]=process.argv.slice(2);
if(!csv||!authorization||!report||(mode&&mode!=='--apply'))throw Error('Usage: npm run range:import -- input.csv private-permission.json NEW-report.json [--apply]');
const stat=await fs.stat(csv);if(stat.size>10*1024*1024)throw Error('CSV too large');
const result=prepareImport(await fs.readFile(csv,'utf8'),JSON.parse(await fs.readFile(authorization,'utf8')),SONGS,VERIFIED_RANGE_ALL);
await fs.writeFile(report,JSON.stringify(result,null,2)+'\n',{flag:'wx',mode:0o600});
console.log(JSON.stringify(Object.fromEntries(Object.entries(result).map(([k,v])=>[k,v.length]))));
if(mode==='--apply'){
 if(result.rejected.length||result.conflicts.length||!result.accepted.length||VERIFIED_RANGE_ALL.length+result.accepted.length>SONGS.length)throw Error('Apply blocked: resolve conflicts/errors or capacity first');
 const dest=fileURLToPath(new URL('../src/songs-verified-batch-34.js',import.meta.url)),original=await fs.readFile(dest,'utf8'),expected='export const VERIFIED_RANGE_BATCH_34 = '+JSON.stringify(batch,null,2);
 if(original.trim()!==expected.trim())throw Error('Unexpected registry format');
 const tmp=dest+'.authorized-tmp';await fs.writeFile(tmp,'export const VERIFIED_RANGE_BATCH_34 = '+JSON.stringify([...batch,...result.accepted],null,2)+'\n',{flag:'wx'});
 if(await fs.readFile(dest,'utf8')!==original){await fs.unlink(tmp);throw Error('Registry changed concurrently');}
 await fs.rename(tmp,dest);console.log('Local append only; run npm run build and review before commit.');
}
