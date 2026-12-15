export function noteMidi(value){
 const s=String(value??'').normalize('NFKC').trim().replaceAll('♯','#').replaceAll('♭','b');
 const band=s.match(/^(low|mid1|mid2|hi|hihi)([A-G])(#?)$/i);
 if(band){const m=({low:33,mid1:45,mid2:57,hi:69,hihi:81})[band[1].toLowerCase()]+({A:0,B:2,C:3,D:5,E:7,F:8,G:10})[band[2].toUpperCase()]+(band[3]?1:0);return m<=92?m:null;}
 const sci=s.match(/^([A-G])([#b]?)([1-7])$/i);if(!sci)return null;
 const m=12*(Number(sci[3])+1)+({C:0,D:2,E:4,F:5,G:7,A:9,B:11})[sci[1].toUpperCase()]+(sci[2]==='#'?1:sci[2].toLowerCase()==='b'?-1:0);return m>=33&&m<=92?m:null;
}

export function noteLabel(m){return Number.isInteger(m)&&m>=33&&m<=92?['low','mid1','mid2','hi','hihi'][Math.floor((m-33)/12)]+['A','A#','B','C','C#','D','D#','E','F','F#','G','G#'][(m-33)%12]:null;}

export function sourceHost(s){if(typeof s!=='string'||s.length>1000||/[\s\\<>"\u0000-\u001f]/.test(s))return null;const m=s.match(/^https:\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)+)\/([^?#]+)(?:[?#].*)?$/i);return m&&m[2].replaceAll('/','')?m[1].toLowerCase():null;}

export function registerDetails(song){
 if(song?.rangeVerified!==true)return null;
 const low=noteMidi(song.chestLowLabel),high=noteMidi(song.chestHighLabel),fal=noteMidi(song.falsettoHighLabel),allLow=noteMidi(song.lowLabel),allHigh=noteMidi(song.highLabel);
 if(allLow===null||allHigh===null||allLow>allHigh)return null;
 const inside=m=>m!==null&&m>=allLow&&m<=allHigh;
 const l=inside(low)?low:null,h=inside(high)?high:null,f=inside(fal)?fal:null;
 if(l!==null&&h!==null&&l>h)return null;
 return {chestLow:l,chestHigh:h,falsettoHigh:f,chestLowLabel:noteLabel(l),chestHighLabel:noteLabel(h),falsettoHighLabel:noteLabel(f)};
}

export function allowedProvider(row){return Boolean(row?.rangeMethod==='licensed-provider-csv'&&row.rangeVerified===true&&typeof row.rangeProvider==='string'&&row.rangeProvider.trim()&&typeof row.permissionId==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(row.permissionId)&&sourceHost(row.rangeSource));}
