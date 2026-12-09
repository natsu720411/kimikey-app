import {makeDraft} from './core.js';
import {searchUrl} from './video-lookup.js';
const $=id=>document.getElementById(id);
let worker=null,ctx=null,run=0,draft=null,audioURL=null;
const setBusy=b=>{$('start').disabled=b;$('cancel').disabled=!b;};
const resetAudio=()=>{ $('audio').pause();$('audio').removeAttribute('src');if(audioURL)URL.revokeObjectURL(audioURL);audioURL=null; };
function stop(){run++;if(worker)worker.terminate();worker=null;if(ctx){ctx.close().catch(()=>{});ctx=null;}setBusy(false);}
$('cancel').onclick=()=>{stop();$('status').textContent='解析を中止しました。';};
$('form').addEventListener('submit',async event=>{
 event.preventDefault();stop();const id=run;draft=null;resetAudio();$('result').hidden=true;$('progress').value=0;setBusy(true);
 const meta=Object.fromEntries(['artist','title','sourceId','rightsBasis'].map(k=>[k,$(k).value]));for(const k of ['rightsConfirmed','isolatedVocal','originalKey','fullSong'])meta[k]=$(k).checked;
 try{makeDraft(meta,{});const file=$('file').files[0];if(!file||file.size>100*1024*1024)throw Error('100MB以下の音源を選んでください');
 const AudioContextClass=window.AudioContext||window.webkitAudioContext;if(!AudioContextClass)throw Error('このブラウザは音声解析に対応していません');
 $('status').textContent='音源を読み込んでいます。';ctx=new AudioContextClass();const localContext=ctx;const bytes=await file.arrayBuffer();if(id!==run)return;const buffer=await localContext.decodeAudioData(bytes);if(id!==run)return;await localContext.close();if(id!==run)return;ctx=null;
 if(buffer.numberOfChannels!==1)throw Error('モノラルの単独ボーカル音源を選んでください');if(buffer.duration>600||buffer.duration<.5)throw Error('0.5秒〜10分の音源を選んでください');
 const samples=new Float32Array(buffer.getChannelData(0));worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});
 $('status').textContent='端末内で解析中…';worker.onmessage=({data})=>{if(id!==run)return;if(data.progress!==undefined){$('progress').value=data.progress;return;}if(data.error){stop();$('status').textContent=data.error;return;}if(data.result){draft=data.result;stop();$('progress').value=100;$('status').textContent=draft.status==='needs-review'?'解析完了：確認待ちです。':'安定した音程を十分に検出できませんでした。';$('range').textContent=draft.lowLabel?'最低音候補 '+draft.lowLabel+' / 最高音候補 '+draft.highLabel:'音域候補なし';$('quality').textContent='安定音フレーム率 '+Math.round(draft.stableFraction*100)+'%（正解率ではありません）';$('evidence').textContent=JSON.stringify({low:draft.lowEvidence,high:draft.highEvidence,qualityFlags:draft.qualityFlags,reviewPriority:draft.reviewPriority,methodAgreement:draft.methodAgreement,secondary:draft.secondary,warnings:draft.warnings},null,2);$('low').disabled=!draft.lowEvidence;$('high').disabled=!draft.highEvidence;audioURL=URL.createObjectURL(file);$('audio').src=audioURL;$('result').hidden=false;}};
 worker.onerror=()=>{if(id===run){stop();$('status').textContent='解析処理に失敗しました。';}};worker.postMessage({samples,sampleRate:buffer.sampleRate,meta},[samples.buffer]);
 }catch(e){if(id===run){stop();$('status').textContent=e.message||'音源を読み込めませんでした。';}}
});
for(const [id,k] of [['low','lowEvidence'],['high','highEvidence']])$(id).onclick=()=>{if(!draft?.[k])return;$('audio').currentTime=Math.max(0,draft[k].startSeconds-.25);$('audio').play().catch(()=>{});};
$('download').onclick=()=>{if(!draft)return;const url=URL.createObjectURL(new Blob([JSON.stringify(draft,null,2)+'\n'],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='kimikey-range-draft.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
window.addEventListener('pagehide',()=>{stop();resetAudio();});

$('youtube-search').onclick=()=>{const a=$('artist').value.trim(),t=$('title').value.trim();if(!a||!t){$('status').textContent='アーティスト名と曲名を入力してください。';return;}window.open(searchUrl(a,t),'_blank','noopener,noreferrer');};
