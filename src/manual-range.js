// Normalize manually entered vocal ranges before allowing them into local storage.
export const VALID_MIDI_MIN = 36
export const VALID_MIDI_MAX = 96
function readPair(low, high, label) {
  if (low === '' && high === '') return { low: null, high: null }
  if (low === '' || high === '') throw new Error(label + 'は最低音と最高音の両方を選んでください')
  const a = Number(low), b = Number(high)
  if (!Number.isInteger(a) || !Number.isInteger(b) ||
      a < VALID_MIDI_MIN || b > VALID_MIDI_MAX || a > b)
    throw new Error(label + 'の範囲が正しくありません。最低音が最高音以下になるようにしてください')
  return { low: a, high: b }
}
export function validateManualRanges({limitLow='',limitHigh='',comfortLow='',comfortHigh=''}={}) {
  const limit=readPair(limitLow,limitHigh,'限界音域')
  const comfort=readPair(comfortLow,comfortHigh,'快適音域')
  if (limit.low===null && comfort.low===null)
    throw new Error('限界音域または快適音域を入力してください')
  if (limit.low!==null && comfort.low!==null &&
      (comfort.low<limit.low || comfort.high>limit.high))
    throw new Error('快適音域は限界音域の内側に設定してください')
  return {
    limitLowestMidi:limit.low,limitHighestMidi:limit.high,
    comfortLowestMidi:comfort.low,comfortHighestMidi:comfort.high,
  }
}
