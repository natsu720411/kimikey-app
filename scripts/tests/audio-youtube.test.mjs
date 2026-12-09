import test from 'node:test';import assert from 'node:assert/strict';import {analyzeVocal,compareRanges} from '../../public/audio-range-lab/core.js';import {searchUrl,classifyCandidate} from '../../public/audio-range-lab/video-lookup.js';
test('two pitch methods agree for synthetic harmonics',()=>{const rate=12000;const x=Float32Array.from({length:rate*2},(_,i)=>{const f=i<rate?220:440;return .3*Math.sin(2*Math.PI*f*i/rate)+.1*Math.sin(4*Math.PI*f*i/rate)});const r=analyzeVocal(x,rate);assert.equal(r.minMidi,57);assert.equal(r.maxMidi,69);assert.equal(r.methodAgreement,'same-endpoints');assert.equal(r.rangeVerified,false);});
test('disagreement does not replace primary or mark verified',()=>{const r={status:'needs-review',minMidi:57,maxMidi:69,qualityFlags:[]};const c=compareRanges(r,{...r,maxMidi:81});assert.equal(c.maxMidi,69);assert.equal(c.methodAgreement,'different-endpoints');assert.ok(c.qualityFlags.includes('second-method-range-disagreement'));assert.equal(c.rangeVerified,false);});
test('YouTube search links and candidate safeguards',()=>{const song={artist:'A & B',title:'曲名'};assert.equal(new URL(searchUrl(song.artist,song.title)).searchParams.get('search_query'),'A & B 曲名 公式 MV');const item={id:{videoId:'abcdefghijk'},snippet:{title:'A & B 曲名 cover',channelTitle:'A & B',channelId:'known'}};const c=classifyCandidate(song,item,['known']);assert.equal(c.versionWarning,true);assert.equal(c.priority,'low-priority');assert.equal(c.officialConfirmed,false);assert.equal(c.rightsConfirmed,false);assert.equal(classifyCandidate(song,{id:{videoId:'invalid'}}),null);});

import {buildPriority} from '../audio-priority-core.mjs';
test('priority queue excludes verified songs, deduplicates, and uses historical chart only as fallback',()=>{
 const a={artist:'A',title:'同名'},b={artist:'B',title:'同名'},c={artist:'C',title:'曲'},d={artist:'D',title:'曲'};
 const chart=(s,rank,date)=>({...s,chartType:'hot100',chartRank:rank,chartDate:date,chartSource:'https://example.com'});
 const r=buildPriority([a,b,c,d,d],[a],new Map([['D\u0000曲',3]]),[chart(b,2,'2026-12-02'),chart(c,1,'2026-11-25')],4);
 assert.equal(r.missing,3);assert.equal(r.target,3);assert.deepEqual(r.rows.map(x=>x.artist),['D','B','C']);
 assert.equal(r.rows[1].priorityReason,'historical-chart');assert.equal(r.rows[1].chartRank,2);assert.equal(r.rows[1].requests,0);
 assert.equal(buildPriority([a,b],[a],new Map(),[],1).rows.length,0);
 assert.equal(buildPriority([b],[],new Map(),[chart(b,101,'2026-12-02')],1).rows[0].priorityReason,'no-demand-data');
});
