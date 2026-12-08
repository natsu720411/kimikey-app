import test from 'node:test'
import assert from 'node:assert/strict'
import { pickResumeSong } from '../../src/revisit-experience.js'
const a={title:'花占い',artist:'Vaundy'}
const b={title:'HAPPY BIRTHDAY',artist:'back number'}
const ak='Vaundy\u0000花占い',bk='back number\u0000HAPPY BIRTHDAY'
test('resume previously viewed song without sending or changing saved data',()=>{
  const notes={[bk]:{status:'練習中',keyShift:-2,updatedAt:10}}
  const x=pickResumeSong([ak],[bk],notes,[a,b])
  assert.equal(x.song,a)
  assert.equal(x.note,null)
  assert.equal(notes[bk].keyShift,-2)
})
test('revisit uses saved records if no recent song',()=>{
  const notes={[bk]:{status:'歌えた',keyShift:0,updatedAt:10}}
  assert.equal(pickResumeSong([],[],notes,[a,b]).song,b)
})
test('unknown songs and invalid shapes never render a resume card',()=>{
  assert.equal(pickResumeSong(['unknown'],['unknown'],{},[a,b]),null)
  assert.equal(pickResumeSong([],[],{},[a,b]),null)
})
