import test from 'node:test'
import assert from 'node:assert/strict'
import {estimate,evaluate} from '../../src/familiar.js'
import {SONGS} from '../../src/songs-ui.js'
import {registerDetails} from '../../src/range-registers.js'
const song={minMidi:50,maxMidi:70}
test('shifted records do not treat failures as successes',()=>{
 const entry={song,status:'高かった',keyShift:-2}
 assert.equal(estimate([entry]),null)
 assert.deepEqual(estimate([entry,{song,status:'歌えた',keyShift:1}]),{lo:51,hi:71,count:1,conflict:true})
})
test('bounded shifts, original key, impossible spans',()=>{
 const r={lo:48,hi:68}
 assert.equal(evaluate(song,r).key,-2)
 assert.equal(evaluate(song,r,true).miss,2)
 assert.equal(evaluate(song,{lo:55,hi:65}).miss,10)
 assert.equal(evaluate(song,{lo:35,hi:55}).key,-6)
})
test('four dated source checks, including chest above falsetto',()=>{
 for(const [title,low,chest,fal,high] of [['Golden',50,81,76,81],['紡ぐ',57,71,75,75],['ファタール',41,70,72,72],['あした世界が終わるとしても',50,72,76,76]]){
 const s=SONGS.find(x=>x.title===title&&x.reviewDate==='2026-12-27')
 const r=registerDetails(s)
 assert.deepEqual([s.minMidi,r.chestHigh,r.falsettoHigh,s.maxMidi],[low,chest,fal,high])
 }
})
