import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {VERIFIED_RANGE_BATCH_34 as batch} from '../src/songs-verified-batch-34.js';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),site='https://kimikey-app.vercel.app/audio-range-lab/evidence/';
const escape=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
for(const s of batch.filter(s=>s.rangeMethod==='independent-audio-reviewed')){
 const id=createHash('sha256').update(s.artist+'\u0000'+s.title).digest('hex').slice(0,24),e=s.audioEvidence;
 if(s.rangeSource!==site+id+'/'||!e||!e.publicSource||!e.publicRights||!/^[a-f0-9]{64}$/.test(e.audioSha256)||!Number.isFinite(e.lowSeconds)||!Number.isFinite(e.highSeconds)||!Number.isFinite(e.durationSeconds)||!Number.isFinite(e.stableFraction)||e.lowSeconds<0||e.highSeconds<0||e.lowSeconds>e.durationSeconds||e.highSeconds>e.durationSeconds)throw Error('Missing reviewed audio provenance');
 const folder=path.join(root,'public/audio-range-lab/evidence',id);fs.mkdirSync(folder,{recursive:true});
 fs.writeFileSync(path.join(folder,'index.html'),'<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,follow"><title>独自音域解析の確認記録</title><main style="max-width:720px;margin:32px auto;padding:16px;font:16px/1.8 system-ui"><a href="/audio-range-lab/">音域解析ラボ</a><h1>'+escape(s.artist+'「'+s.title+'」の独自解析記録')+'</h1><p>人による確認済みの音域候補です。音源そのものは公開しません。</p><dl><dt>音源の識別情報</dt><dd>'+escape(e.publicSource)+'</dd><dt>利用根拠</dt><dd>'+escape(e.publicRights)+'</dd><dt>最低音・時刻</dt><dd>'+escape(s.lowLabel)+' / '+e.lowSeconds+'秒</dd><dt>最高音・時刻</dt><dd>'+escape(s.highLabel)+' / '+e.highSeconds+'秒</dd><dt>解析方式</dt><dd>'+escape(e.algorithm)+'</dd><dt>安定音フレーム割合</dt><dd>'+Math.round(e.stableFraction*100)+'%</dd></dl><p>歌唱版・分離精度・短い音により差が生じる場合があります。</p></main></html>');
}
