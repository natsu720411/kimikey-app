import test from 'node:test'
import assert from 'node:assert/strict'
import {originalKeyMatches,artistMatches,compareRanges} from '../../src/original-key-fit.js'
const song=(artist,title,minMidi,maxMidi,extra={})=>({artist,title,minMidi,maxMidi,rangeVerified:true,rangeSource:'https://example.com/song',...extra})
const r={low:50,high:70}
test('original key requires both bounds without transposition and sorts by minimum margin',()=>{const a=song('A','a',55,65),b=song('A','b',50,70);assert.deepEqual(originalKeyMatches([b,a,a,song('A','c',49,68),song('A','d',50,71),song('A','e',55,65,{rangeVerified:false}),song('A','f',55,65,{rangeSource:''})],r).map(x=>x.song.title),['a','b']);assert.deepEqual(originalKeyMatches([a],{low:70,high:50}),[])})
test('artist ratios only use source-confirmed songs, exclude tiny samples and do not infer vocal range',()=>{const rows=[...Array.from({length:5},(_,i)=>song('A','a'+i,55,65)),...Array.from({length:5},(_,i)=>song('B','b'+i,i?55:45,65)),song('C','c',55,65),song('A','unknown',55,65,{rangeVerified:false})];const a=artistMatches(rows,r);assert.deepEqual(a.map(g=>[g.artist,g.fit,g.total,g.ratio]),[['A',5,5,1],['B',4,5,.8]])})
test('friend overlap handles touching, disjoint and invalid bounds',()=>{assert.equal(compareRanges({low:40,high:50},{low:50,high:60}).sharedNotes,1);assert.equal(compareRanges({low:40,high:49},{low:50,high:60}).overlap,null);assert.equal(compareRanges(r,{low:80,high:40}),null)})
