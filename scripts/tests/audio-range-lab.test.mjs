import test from 'node:test'
import assert from 'node:assert/strict'
import {midiLabel,analyzeVocal,makeDraft,parseWav} from '../../public/audio-range-lab/core.js'
function runChecks(assert) {
  const rate=12000,tone=(notes,seconds=.5)=>Float32Array.from({length:Math.floor(rate*seconds*notes.length)},(_,i)=>{const m=notes[Math.floor(i/(rate*seconds))];return m===null?0:.3*Math.sin(2*Math.PI*440*2**((m-69)/12)*i/rate)});
  let r=analyzeVocal(tone([null,48,60,72,null]),rate);assert(r.minMidi===48&&r.maxMidi===72&&r.lowLabel==='mid1C'&&r.highLabel==='hiC','known notes and silence');
  let silent=analyzeVocal(tone([null,null]),rate);assert(silent.status==='insufficient-pitch'&&silent.lowLabel===null,'silence rejected');
  let noiseSeed=7;let noise=Float32Array.from({length:rate},()=>{noiseSeed=(Math.imul(noiseSeed,1664525)+1013904223)>>>0;return (noiseSeed/4294967296-.5)*.5});assert(analyzeVocal(noise,rate).lowLabel===null,'white noise rejected');
  let short=new Float32Array(rate*2);short.set(tone([60],1),0);short.set(tone([84],.04),rate+400);r=analyzeVocal(short,rate);assert(r.maxMidi===60,'short transient ignored');
  assert(midiLabel(57)==='mid2A'&&midiLabel(92)==='hihiG#'&&midiLabel(93)===null,'label convention');
  let blocked=false;try{makeDraft({},r)}catch{blocked=true}assert(blocked,'metadata gate');
  const draft=makeDraft({artist:'test',title:'test',sourceId:'local original',rightsBasis:'self-created',rightsConfirmed:true,isolatedVocal:true,originalKey:true,fullSong:true},r);assert(!draft.rangeVerified&&draft.reviewStatus==='pending','never auto verified');
  const buffer=new Uint8Array(44+rate*2),v=new DataView(buffer.buffer),put=(p,s)=>{for(let i=0;i<s.length;i++)v.setUint8(p+i,s.charCodeAt(i));};put(0,'RIFF');v.setUint32(4,buffer.length-8,true);put(8,'WAVE');put(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);put(36,'data');v.setUint32(40,rate*2,true);let src=tone([64],1);for(let i=0;i<src.length;i++)v.setInt16(44+2*i,Math.round(src[i]*32767),true);const decoded=parseWav(buffer);assert(analyzeVocal(decoded.samples,decoded.sampleRate).minMidi===64,'WAV decoding');
}
test('synthetic pitch, silence, noise, short outliers, review gate and WAV',()=>runChecks((ok,label)=>assert.ok(ok,label)))
