import {noteMidi,noteLabel,sourceHost,allowedProvider} from '../src/range-registers.js';
export function csvRows(text){
 const rows=[];let row=[],field='',quoted=false,closed=false;const push=()=>{row.push(field);field='';closed=false;};const line=()=>{push();if(row.some(x=>x!==''))rows.push(row);row=[];};text=text.replace(/^\uFEFF/,'');
 for(let i=0;i<text.length;i++){let c=text[i];if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else field+=c;continue;}if(c===','){push();continue;}if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;line();continue;}if(closed)throw Error('Invalid characters after closing quote');if(c==='"'){if(field)throw Error('Invalid CSV quote');quoted=true;}else field+=c;}
 if(quoted)throw Error('Unclosed CSV quote');if(field||row.length||closed)line();return rows;
}

export function prepareImport(text,permission,catalog,existing){
 if(permission?.confirmed!==true||permission.commercialPublication!==true||permission.bulkReuse!==true||permission.freeOfCharge!==true||typeof permission.provider!=='string'||!permission.provider.trim()||typeof permission.privateEvidence!=='string'||!permission.privateEvidence.trim()||!/^[A-Za-z0-9_-]{1,80}$/.test(permission.publicPermissionId||'')||!Array.isArray(permission.hosts)||!permission.hosts.length)throw Error('Explicit free commercial bulk reuse authorization is required');
 const rows=csvRows(text),header=rows.shift()||[],required=['artist','title','low','high','source_url'],optional=['chest_low','chest_high','falsetto_high'];
 if(new Set(header).size!==header.length||!required.every(x=>header.includes(x))||header.some(x=>![...required,...optional].includes(x)))throw Error('Unexpected CSV headers');
 if(!rows.length||rows.length>7000)throw Error('Expected 1–7000 rows');
 const key=s=>s.artist+'\0'+s.title,known=new Set(catalog.map(key)),old=new Map(existing.map(s=>[key(s),s])),seen=new Set(),accepted=[],skipped=[],conflicts=[],rejected=[];
 for(let i=0;i<rows.length;i++){const cells=rows[i];try{
 if(cells.length!==header.length)throw Error('Column count mismatch');
 const x=Object.fromEntries(header.map((h,j)=>[h,cells[j].trim()]));const id=key(x);if(!known.has(id))throw Error('No exact artist/title match');if(seen.has(id))throw Error('Duplicate CSV identity');seen.add(id);
 const low=noteMidi(x.low),high=noteMidi(x.high);if(low===null||high===null||low>high)throw Error('Invalid or reversed overall range');
 const host=sourceHost(x.source_url);if(!host||!permission.hosts.includes(host))throw Error('Source is outside authorized host or not a specific page');
 const record={artist:x.artist,title:x.title,lowLabel:noteLabel(low),highLabel:noteLabel(high),rangeVerified:true,rangeSource:x.source_url,rangeMethod:'licensed-provider-csv',rangeProvider:permission.provider.trim(),permissionId:permission.publicPermissionId};
 for(const [col,field] of [['chest_low','chestLowLabel'],['chest_high','chestHighLabel'],['falsetto_high','falsettoHighLabel']])if(x[col]){const m=noteMidi(x[col]);if(m===null||m<low||m>high)throw Error('Invalid register note');record[field]=noteLabel(m);}
 if(record.chestLowLabel&&record.chestHighLabel&&noteMidi(record.chestLowLabel)>noteMidi(record.chestHighLabel))throw Error('Reversed chest range');
 if(!allowedProvider(record))throw Error('Invalid provenance');
 const previous=old.get(id);if(previous){const differs=previous.lowLabel!==record.lowLabel||previous.highLabel!==record.highLabel||['chestLowLabel','chestHighLabel','falsettoHighLabel'].some(k=>previous[k]&&record[k]&&previous[k]!==record[k]);(differs?conflicts:skipped).push({artist:x.artist,title:x.title,existing:{low:previous.lowLabel,high:previous.highLabel,source:previous.rangeSource},candidate:record});continue;}
 accepted.push(record);
 }catch(e){rejected.push({row:i+2,reason:e.message});}}
 return {accepted,skipped,conflicts,rejected};
}
