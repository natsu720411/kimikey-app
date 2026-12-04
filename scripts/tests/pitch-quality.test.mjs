import test from 'node:test'
import assert from 'node:assert/strict'
import {yinPitchDetection,estimatePitchConfidence,pitchQualityFeedback} from '../../src/pitch-detection.js'
const rate=48000
function wave(freq,noise=0){
 return Float32Array.from({length:4096},(_,i)=>.24*Math.sin(2*Math.PI*freq*i/rate)+noise*Math.sin(2*Math.PI*1931*i/rate))
}
test('stable synthetic pitches are detected with good confidence',()=>{
 for(const freq of [65.4,110,220,440,880]){
  const signal=wave(freq)
  const found=yinPitchDetection(signal,rate,.01)
  assert.ok(found>0,'No pitch for '+freq)
  assert.ok(Math.abs(found/freq-1)<.035,'Pitch drift: '+found)
  assert.ok(estimatePitchConfidence(signal,rate,found)>.65)
 }
})
test('noise contamination reduces confidence',()=>{
 const clean=estimatePitchConfidence(wave(220),rate,220)
 const noise=estimatePitchConfidence(wave(220,.2),rate,220)
 assert.ok(clean>noise,'Clean='+clean+' noise='+noise)
 assert.equal(estimatePitchConfidence(new Float32Array(4096),rate,220),0)
 assert.match(pitchQualityFeedback(.1),/静かな場所/)
})
