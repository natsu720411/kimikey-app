// Display helpers only; presets are examples and must never be saved as measured user ranges.
export const RANGE_PRESETS = Object.freeze([
  { id: 'male-low', label: '男性・低め', low: 45, high: 62 },
  { id: 'male-mid', label: '男性・平均', low: 49, high: 67 },
  { id: 'female-mid', label: '女性・平均', low: 57, high: 74 },
  { id: 'female-high', label: '女性・高め', low: 60, high: 79 },
])

export function formatKaraokeKey(shift) {
  if (!Number.isInteger(shift) || shift < -12 || shift > 12) return '未設定'
  return shift === 0 ? '原キー' : shift > 0 ? '+' + shift : String(shift)
}

export function createRangeComparison(userLow, userHigh, songLow, songHigh, shift = 0) {
  const values = [userLow, userHigh, songLow, songHigh, shift]
  if (!values.every(Number.isFinite) || userLow > userHigh || songLow > songHigh) return null
  const shiftedLow = songLow + shift
  const shiftedHigh = songHigh + shift
  const axisLow = Math.min(userLow, shiftedLow) - 2
  const axisHigh = Math.max(userHigh, shiftedHigh) + 2
  const span = axisHigh - axisLow
  if (span <= 0) return null
  const bar = (low, high) => ({
    left: ((low - axisLow) / span) * 100,
    width: ((high - low) / span) * 100,
  })
  const overlap = Math.max(0, Math.min(userHigh, shiftedHigh) - Math.max(userLow, shiftedLow))
  return {
    user: bar(userLow, userHigh),
    song: bar(shiftedLow, shiftedHigh),
    axisLow,
    axisHigh,
    shiftedLow,
    shiftedHigh,
    overlap,
  }
}
