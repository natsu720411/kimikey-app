import test from 'node:test'
import assert from 'node:assert/strict'
import {matchChartEntry,findExactSong} from '../ranking-matcher.mjs'
const songs=[{artist:'星野源',title:'恋'}, {artist:'back number',title:'恋'}, {artist:'back number',title:'クリスマスソング'},{artist:'M!LK',title:'好きすぎて滅!'}]
test('same title is matched with same artist only',()=>{
 assert.deepEqual(matchChartEntry('2 恋 星野源','DAM',2,songs),{title:'恋',artist:'星野源',source:'DAM',rank:2})
 assert.deepEqual(matchChartEntry('3 クリスマスソング back number','DAM',3,songs),{title:'クリスマスソング',artist:'back number',source:'DAM',rank:3})
 assert.equal(matchChartEntry('恋 星野源','DAM',3,[songs[1]]),null)
})
test('partial title matching never creates fake ranked songs',()=>{
 assert.equal(matchChartEntry('クリスマスソング back number','DAM',3,[songs[1]]),null)
 assert.equal(matchChartEntry('好きすぎて滅! M!LK','JOYSOUND',2,songs)?.title,'好きすぎて滅!')
 assert.equal(matchChartEntry('好きすぎて滅! M!LK','JOYSOUND',101,songs),null)
 assert.equal(findExactSong('恋','星野源',songs)?.artist,'星野源')
 assert.equal(findExactSong('恋','unknown',songs),null)
})
