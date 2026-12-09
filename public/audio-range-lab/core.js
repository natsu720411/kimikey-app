export function midiLabel(midi) {
  if (!Number.isInteger(midi) || midi<33 || midi>92) return null;
  return ['low','mid1','mid2','hi','hihi'][Math.floor((midi-33)/12)]+['A','A#','B','C','C#','D','D#','E','F','F#','G','G#'][(midi-33)%12];
}

function estimateFrame(x,start,rate,gate) {
  const maxLag=Math.floor(rate/55), minLag=Math.max(2,Math.floor(rate/1600)), span=Math.round(rate*.032);
  let sum=0, power=0, clips=0;
  for(let i=0;i<span+maxLag;i++){let v=x[start+i];sum+=v;power+=v*v;if(Math.abs(v)>=.995)clips++;}
  let n=span+maxLag, rms=Math.sqrt(Math.max(0,power/n-(sum/n)**2));
  if(rms<gate||clips/n>.02)return null;
  const cm=new Float64Array(maxLag+1);cm[0]=1;let running=0;
  for(let lag=1;lag<=maxLag;lag++){let d=0;for(let j=0;j<span;j++){let delta=x[start+j]-x[start+j+lag];d+=delta*delta;}running+=d;cm[lag]=running>1e-12?d*lag/running:1;}
  let lag=minLag;
  while(lag<maxLag-1&&cm[lag]>=.12)lag++;
  if(lag>=maxLag-1)return null;
  while(lag<maxLag-1&&cm[lag+1]<cm[lag])lag++;
  if(cm[lag]>.12)return null;
  const den=2*(2*cm[lag]-cm[lag-1]-cm[lag+1]);
  const shift=den?Math.max(-.5,Math.min(.5,(cm[lag+1]-cm[lag-1])/den)):0;
  const hz=rate/(lag+shift), exact=69+12*Math.log2(hz/440), midi=Math.round(exact);
  if(hz<55||hz>1600||!midiLabel(midi)||Math.abs(exact-midi)>.40)return null;
  return {midi,confidence:1-cm[lag],hz};
}

function analyzeRawVocal(samples,sampleRate,onProgress=()=>{},detector=estimateFrame) {
  if(!(samples instanceof Float32Array)||!Number.isFinite(sampleRate)||sampleRate<8000||sampleRate>192000)throw Error('対応外の音声形式です');
  const duration=samples.length/sampleRate;
  if(duration<.5||duration>600)throw Error('音源の長さは0.5秒〜10分にしてください');
  const rate=Math.min(12000,sampleRate), ratio=sampleRate/rate;
  const x=new Float32Array(Math.floor(samples.length/ratio));
  for(let i=0;i<x.length;i++){let a=Math.floor(i*ratio),b=Math.min(samples.length,Math.max(a+1,Math.floor((i+1)*ratio)));let s=0;for(let j=a;j<b;j++){if(!Number.isFinite(samples[j]))throw Error('不正な音声サンプル');s+=samples[j]}x[i]=s/(b-a);}
  const hop=Math.round(rate*.02), frame=Math.round(rate*.032)+Math.floor(rate/55), levels=[];
  for(let p=0;p+hop<=x.length;p+=hop){let sum=0;for(let j=p;j<p+hop;j++)sum+=x[j]*x[j];levels.push(Math.sqrt(sum/hop));}
  levels.sort((a,b)=>a-b);const gate=Math.max(.003,(levels[Math.floor(levels.length*.90)]||0)*.05);
  let frames=0,voiced=0,stable=0,run=null;const segments=[];
  const flush=()=>{if(run&&run.count>=5){const seconds=run.count*hop/rate;segments.push({midi:run.midi,label:midiLabel(run.midi),startSeconds:+(run.start/rate).toFixed(3),endSeconds:+((run.start+run.count*hop+frame-hop)/rate).toFixed(3),stableSeconds:+seconds.toFixed(3),confidence:+(run.conf/run.count).toFixed(3)});stable+=run.count;}run=null;};
  for(let p=0;p+frame<=x.length;p+=hop){const f=detector(x,p,rate,gate);frames++;if(f){voiced++;if(run&&run.midi===f.midi){run.count++;run.conf+=f.confidence}else{flush();run={midi:f.midi,start:p,count:1,conf:f.confidence}}}else flush();if(frames%100===0)onProgress(Math.min(99,Math.round(p/x.length*100)));}
  flush();onProgress(100);
  const sorted=[...segments].sort((a,b)=>a.midi-b.midi||b.stableSeconds-a.stableSeconds);
  const low=sorted[0]||null, high=sorted.length?segments.filter(s=>s.midi===sorted[sorted.length-1].midi).sort((a,b)=>b.stableSeconds-a.stableSeconds)[0]:null;
  const usable=stable>=10&&!!low&&!!high;
  return {algorithm:'kimikey-yin-stable-v1',durationSeconds:+duration.toFixed(3),status:usable?'needs-review':'insufficient-pitch',rangeVerified:false,lowLabel:usable?low.label:null,highLabel:usable?high.label:null,minMidi:usable?low.midi:null,maxMidi:usable?high.midi:null,lowEvidence:usable?low:null,highEvidence:usable?high:null,voicedFraction:+(voiced/Math.max(1,frames)).toFixed(3),stableFraction:+(stable/Math.max(1,frames)).toFixed(3),segments,warnings:['単独ボーカル専用。伴奏・ハモリ・音程補正・移調があると誤検出します。','安定音のみを採用するため、短い音や大きく揺れる音は見逃す場合があります。','原曲との一致、最低音・最高音の時刻、オクターブ誤検出を人が確認してください。']};
}

export function makeDraft(meta,result) {
  if(!meta||!['artist','title','sourceId','rightsBasis'].every(k=>typeof meta[k]==='string'&&meta[k].trim())||meta.rightsConfirmed!==true||meta.isolatedVocal!==true||meta.originalKey!==true||meta.fullSong!==true)throw Error('曲名・歌手・音源識別情報・利用許諾の根拠と全確認項目が必要です');
  return {...result,artist:meta.artist.trim(),title:meta.title.trim(),sourceId:meta.sourceId.trim(),rightsBasis:meta.rightsBasis.trim(),rightsConfirmed:true,isolatedVocal:true,originalKey:true,fullSong:true,rangeVerified:false,reviewStatus:'pending'};
}

export function parseWav(bytes) {
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength), tag=p=>String.fromCharCode(v.getUint8(p),v.getUint8(p+1),v.getUint8(p+2),v.getUint8(p+3));
  if(v.byteLength<44||tag(0)!=='RIFF'||tag(8)!=='WAVE')throw Error('RIFF WAV形式が必要です');
  let fmt=null,data=null;
  for(let p=12;p+8<=v.byteLength;){const id=tag(p),size=v.getUint32(p+4,true),q=p+8;if(q+size>v.byteLength)throw Error('破損したWAV');if(id==='fmt '&&size>=16)fmt={format:v.getUint16(q,true),channels:v.getUint16(q+2,true),rate:v.getUint32(q+4,true),bits:v.getUint16(q+14,true)};if(id==='data')data={q,size};p=q+size+(size%2);}
  if(!fmt||!data||fmt.channels!==1||!((fmt.format===1&&fmt.bits===16)||(fmt.format===3&&fmt.bits===32)))throw Error('モノラルPCM16またはfloat32 WAVが必要です');
  const stride=fmt.bits/8;if(data.size%stride)throw Error('不正なWAVデータ長');if(fmt.rate<8000||fmt.rate>192000||data.size/stride/fmt.rate>600)throw Error('サンプルレートまたは長さが対応範囲外です');
  const samples=new Float32Array(data.size/stride);for(let i=0;i<samples.length;i++)samples[i]=fmt.format===1?v.getInt16(data.q+i*stride,true)/32768:v.getFloat32(data.q+i*stride,true);
  return {samples,sampleRate:fmt.rate};
}

export function assess(result){
 const warnings=[...(result.warnings||[])],segments=result.segments||[];
 const byMidi=new Map();
 for(const s of segments){const x=byMidi.get(s.midi)||{count:0,seconds:0};x.count++;x.seconds+=s.stableSeconds;byMidi.set(s.midi,x);}
 const issues=[];
 for(const [name,e] of [['low',result.lowEvidence],['high',result.highEvidence]]){
  if(!e)continue;const support=byMidi.get(e.midi),octave=byMidi.get(e.midi+(name==='low'?12:-12));
  if(support.seconds<.24)issues.push(name+'-short-support');
  if(e.confidence<.92)issues.push(name+'-weak-periodicity');
  if(octave&&octave.seconds>support.seconds*4&&support.count===1&&support.seconds<.35)issues.push(name+'-possible-octave-error');
 }
 if(result.stableFraction<.20)issues.push('low-stable-coverage');
 if(result.status!=='needs-review')issues.push('insufficient-pitch');
 if(issues.length)warnings.push('要注意: '+issues.join(', ')+'。候補音と周辺音を聴いて確認してください。');
 return {...result,qualityFlags:issues,reviewPriority:issues.length?'high':'normal',warnings,rangeVerified:false};
}

function estimateCorrelationFrame(x,start,rate,gate) {
 const maxLag=Math.floor(rate/55),minLag=Math.max(2,Math.floor(rate/1600)),span=Math.round(rate*.032);
 let sum=0,power=0,clips=0;
 for(let i=0;i<span+maxLag;i++){let v=x[start+i];sum+=v;power+=v*v;if(Math.abs(v)>=.995)clips++;}
 const n=span+maxLag,rms=Math.sqrt(Math.max(0,power/n-(sum/n)**2));if(rms<gate||clips/n>.02)return null;
 let a=0,aa=0;for(let j=0;j<span;j++){const v=x[start+j];a+=v;aa+=v*v;}
 const corr=new Float64Array(maxLag+1);
 for(let lag=minLag-1;lag<=maxLag;lag++){let b=0,bb=0,ab=0;for(let j=0;j<span;j++){let u=x[start+j],v=x[start+j+lag];b+=v;bb+=v*v;ab+=u*v;}const den=Math.sqrt(Math.max(0,(aa-a*a/span)*(bb-b*b/span)));corr[lag]=den>1e-10?(ab-a*b/span)/den:0;}
 let lag=-1;
 for(let i=minLag;i<maxLag;i++)if(corr[i]>=.85&&corr[i]>=corr[i-1]&&corr[i]>=corr[i+1]){lag=i;break;}
 if(lag<0)return null;
 const d=2*(2*corr[lag]-corr[lag-1]-corr[lag+1]),shift=d?Math.max(-.5,Math.min(.5,(corr[lag+1]-corr[lag-1])/d)):0;
 const hz=rate/(lag+shift),exact=69+12*Math.log2(hz/440),midi=Math.round(exact);
 if(hz<55||hz>1600||!midiLabel(midi)||Math.abs(exact-midi)>.4)return null;
 return {midi,hz,confidence:Math.max(0,Math.min(1,corr[lag]))};
}

export function reviewAgreementFlags(primary,secondary){
 const flags=[];for(const name of ['low','high']){const a=primary[name+'Evidence'],b=secondary[name+'Evidence'];if(a&&b&&a.midi===b.midi&&[a.startSeconds,b.startSeconds,a.endSeconds,b.endSeconds].every(Number.isFinite)&&Math.max(a.startSeconds,b.startSeconds)>Math.min(a.endSeconds,b.endSeconds)+.15)flags.push(name+'-different-evidence-location');}
 if(Number.isFinite(primary.stableFraction)&&Number.isFinite(secondary.stableFraction)&&Math.abs(primary.stableFraction-secondary.stableFraction)>.2)flags.push('method-coverage-disagreement');return flags;
}

export function compareRanges(primary,secondary){
 const good=primary.status==='needs-review'&&secondary.status==='needs-review';
 const same=good&&primary.minMidi===secondary.minMidi&&primary.maxMidi===secondary.maxMidi;
 const flags=[...(primary.qualityFlags||[]),...reviewAgreementFlags(primary,secondary)];
 if(!good)flags.push('second-method-insufficient');
 else if(!same)flags.push('second-method-range-disagreement');
 const warnings=[...(primary.warnings||[])];if(!same)warnings.push('2方式の一致を確認できません。元音源と候補時刻を再確認してください。');
 return {...primary,algorithm:'kimikey-yin-nccf-v2',secondary:{algorithm:'normalized-autocorrelation-v1',status:secondary.status,lowLabel:secondary.lowLabel,highLabel:secondary.highLabel,minMidi:secondary.minMidi,maxMidi:secondary.maxMidi,stableFraction:secondary.stableFraction,lowEvidence:secondary.lowEvidence,highEvidence:secondary.highEvidence},methodAgreement:same?'same-endpoints':good?'different-endpoints':'insufficient',qualityFlags:[...new Set(flags)],reviewPriority:flags.length?'high':'normal',warnings,rangeVerified:false};
}

export function analyzeVocal(samples,sampleRate,onProgress=()=>{}) { const primary=assess(analyzeRawVocal(samples,sampleRate,p=>onProgress(Math.floor(p/2)))); const secondary=analyzeRawVocal(samples,sampleRate,p=>onProgress(50+Math.floor(p/2)),estimateCorrelationFrame); return compareRanges(primary,secondary); }

