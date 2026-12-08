import test from 'node:test'
import assert from 'node:assert/strict'
import { RANGE_PRESETS, formatKaraokeKey, createRangeComparison } from '../../src/ui-vocal-range.js'

test('four clearly labeled example presets remain within measurable MIDI bounds', () => {
  assert.equal(RANGE_PRESETS.length, 4)
  assert.equal(new Set(RANGE_PRESETS.map(x => x.id)).size, 4)
  for (const p of RANGE_PRESETS) {
    assert.ok(Number.isInteger(p.low) && Number.isInteger(p.high))
    assert.ok(p.low >= 39 && p.high <= 94 && p.low < p.high)
  }
})
test('comparison positions use the same scale and account for karaoke key shifts', () => {
  const p = createRangeComparison(48, 70, 52, 74, -4)
  assert.ok(p && p.song.left === p.user.left)
  assert.equal(p.shiftedLow, 48)
  assert.equal(p.shiftedHigh, 70)
  assert.equal(p.overlap, 22)
  assert.ok(p.song.left >= 0 && p.song.width <= 100)
  assert.ok(p.axisLow < 48 && p.axisHigh > 70)
})
test('comparison identifies disjoint ranges without implying that they fit', () => {
  const p = createRangeComparison(42, 60, 70, 81, 0)
  assert.equal(p.overlap, 0)
  assert.ok(p.user.left + p.user.width < p.song.left)
})
test('invalid notes and inverted bounds do not render a misleading graph', () => {
  assert.equal(createRangeComparison(null, 70, 50, 75), null)
  assert.equal(createRangeComparison(70, 45, 50, 75), null)
  assert.equal(createRangeComparison(45, 70, NaN, 75), null)
})
test('saved key labels do not fabricate a recommendation', () => {
  assert.equal(formatKaraokeKey(0), '原キー')
  assert.equal(formatKaraokeKey(-2), '-2')
  assert.equal(formatKaraokeKey(3), '+3')
  assert.equal(formatKaraokeKey(undefined), '未設定')
})
