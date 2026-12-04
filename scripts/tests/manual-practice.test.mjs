import {test} from 'node:test'
import assert from 'node:assert/strict'
import {validateManualRanges} from '../../src/manual-range.js'
import {PRACTICE_STEPS,localDateKey,completeChallengeDay,loadChallenge,resetChallenge} from '../../src/practice-challenge.js'
function fakeStorage(){
 const values=new Map()
 return {getItem:key=>values.get(key)??null,setItem:(key,val)=>values.set(key,val),removeItem:key=>values.delete(key)}
}
test('manual input validates bounds, partial entries and nesting',()=>{
 assert.deepEqual(validateManualRanges({limitLow:'48',limitHigh:'72',comfortLow:'50',comfortHigh:'70'}),{
  limitLowestMidi:48,limitHighestMidi:72,comfortLowestMidi:50,comfortHighestMidi:70
 })
 const only=validateManualRanges({comfortLow:'55',comfortHigh:'67'})
 assert.equal(only.limitLowestMidi,null)
 assert.throws(()=>validateManualRanges({limitLow:'53',limitHigh:''}),/両方/)
 assert.throws(()=>validateManualRanges({limitLow:'72',limitHigh:'53'}),/正しく/)
 assert.throws(()=>validateManualRanges({limitLow:'30',limitHigh:'70'}),/正しく/)
 assert.throws(()=>validateManualRanges({limitLow:'48',limitHigh:'70',comfortLow:'46',comfortHigh:'65'}),/内側/)
 assert.throws(()=>validateManualRanges({}),/入力/)
})
test('challenge records at most one check-in per date without sending audio',()=>{
 const storage=fakeStorage()
 const start=new Date(2026,11,5,8)
 assert.equal(localDateKey(start),'2026-12-05')
 assert.deepEqual(completeChallengeDay({storage,date:start}),{saved:true,completed:1})
 assert.deepEqual(completeChallengeDay({storage,date:new Date(2026,11,5,22)}),{saved:false,completed:1})
 for(let day=6;day<=11;day++){
  assert.equal(completeChallengeDay({storage,date:new Date(2026,11,day,8)}).saved,true)
 }
 assert.equal(PRACTICE_STEPS.length,7)
 assert.equal(loadChallenge(storage).length,7)
 assert.equal(completeChallengeDay({storage,date:new Date(2026,11,12)}).saved,false)
 assert.equal(resetChallenge(storage),true)
 assert.deepEqual(loadChallenge(storage),[])
})
