import test from 'node:test'
import assert from 'node:assert/strict'
import {practiceCandidates} from '../../src/practice-picks.js'
const s=(title,low=55,high=67,extra={})=>({artist:'A',title,minMidi:low,maxMidi:high,rangeVerified:true,rangeSource:'https://example.org/song',...extra})
const r={low:50,high:70}
test('both limits enforced; high and low goals reserve two semitones',()=>{for(const goal of ['high','low','balanced']){const x=practiceCandidates([s('a'),s('b',40,80),s('c',55,67,{rangeVerified:false}),s('d',55,67,{rangeSource:''})],r,{},goal);assert.equal(x.length,1);assert.ok(x[0].lower>=0&&x[0].upper>=0);if(goal==='high')assert.ok(x[0].upper>=2);if(goal==='low')assert.ok(x[0].lower>=2)}})
test('personal feedback suggests one safer step and excludes already sung and duplicate songs',()=>{const rows=[s('a'),s('a'),s('b'),s('c')];const n={'A\\u0000a':{status:'高かった',keyShift:0},'A\\u0000b':{status:'歌えた',keyShift:0}};const notes=Object.fromEntries(Object.entries(n).map(([k,v])=>[k.replace('\\u0000','\u0000'),v]));const x=practiceCandidates(rows,r,notes,'high');assert.equal(x.length,2);assert.equal(x[0].song.title,'a');assert.equal(x[0].shift,-1);assert.ok(!x.some(x=>x.song.title==='b'))})
test('invalid input does not guess',()=>{assert.deepEqual(practiceCandidates([s('a')],{low:70,high:50}),[]);assert.deepEqual(practiceCandidates([s('a')],r,{},'unknown'),[])})
