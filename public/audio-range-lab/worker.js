import {analyzeVocal,makeDraft} from './core.js';
self.onmessage=({data})=>{try{const result=analyzeVocal(data.samples,data.sampleRate,p=>self.postMessage({progress:p}));self.postMessage({result:makeDraft(data.meta,result)});}catch(e){self.postMessage({error:String(e.message||e)});}};
