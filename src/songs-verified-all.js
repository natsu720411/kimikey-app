import { VERIFIED_RANGE_100 } from './songs-verified-100.js'
import { VERIFIED_RANGE_100_2 } from './songs-verified-100-2.js'
import { VERIFIED_RANGE_100_3 } from './songs-verified-100-3.js'
import { VERIFIED_RANGE_100_4 } from './songs-verified-100-4.js'
import { VERIFIED_RANGE_100_5 } from './songs-verified-100-5.js'
import { VERIFIED_RANGE_100_6 } from './songs-verified-100-6.js'
import { VERIFIED_RANGE_BATCH_7 } from './songs-verified-batch-7.js'
import { VERIFIED_RANGE_BATCH_8 } from './songs-verified-batch-8.js'
import { VERIFIED_RANGE_BATCH_9 } from './songs-verified-batch-9.js'
import { VERIFIED_RANGE_BATCH_10 } from './songs-verified-batch-10.js'
import { VERIFIED_RANGE_BATCH_11 } from './songs-verified-batch-11.js'
import { VERIFIED_RANGE_BATCH_12 } from './songs-verified-batch-12.js'
import { VERIFIED_RANGE_BATCH_13 } from './songs-verified-batch-13.js'
import { VERIFIED_RANGE_BATCH_14 } from './songs-verified-batch-14.js'
import { VERIFIED_RANGE_BATCH_15 } from './songs-verified-batch-15.js'
import { VERIFIED_RANGE_BATCH_16 } from './songs-verified-batch-16.js'
import { VERIFIED_RANGE_BATCH_17 } from './songs-verified-batch-17.js'
import { VERIFIED_RANGE_BATCH_18 } from './songs-verified-batch-18.js'
import { VERIFIED_RANGE_BATCH_19 } from './songs-verified-batch-19.js'
import { VERIFIED_RANGE_BATCH_20 } from './songs-verified-batch-20.js'
import { VERIFIED_RANGE_BATCH_21 } from './songs-verified-batch-21.js'
import { VERIFIED_RANGE_BATCH_22 } from './songs-verified-batch-22.js'
import { VERIFIED_RANGE_BATCH_23 } from './songs-verified-batch-23.js'
import { VERIFIED_RANGE_BATCH_24 } from './songs-verified-batch-24.js'
import { VERIFIED_RANGE_BATCH_25 } from './songs-verified-batch-25.js'
import { VERIFIED_RANGE_BATCH_26 } from './songs-verified-batch-26.js'
import { VERIFIED_RANGE_BATCH_27 } from './songs-verified-batch-27.js'
import { VERIFIED_RANGE_BATCH_28 } from './songs-verified-batch-28.js'
import { VERIFIED_RANGE_BATCH_29 } from './songs-verified-batch-29.js'
import { VERIFIED_RANGE_BATCH_30 } from './songs-verified-batch-30.js'
import { VERIFIED_RANGE_BATCH_31 } from './songs-verified-batch-31.js'
import { VERIFIED_RANGE_BATCH_32 } from './songs-verified-batch-32.js'
import { VERIFIED_RANGE_BATCH_33 } from './songs-verified-batch-33.js'
import { VERIFIED_RANGE_BATCH_34 } from './songs-verified-batch-34.js'

const PREVIOUS_VERIFIED_RANGE_ALL = [
  ...VERIFIED_RANGE_100,
  ...VERIFIED_RANGE_100_2,
  ...VERIFIED_RANGE_100_3,
  ...VERIFIED_RANGE_100_4,
  ...VERIFIED_RANGE_100_5,
  ...VERIFIED_RANGE_100_6,
  ...VERIFIED_RANGE_BATCH_7,
  ...VERIFIED_RANGE_BATCH_8,
  ...VERIFIED_RANGE_BATCH_9,
  ...VERIFIED_RANGE_BATCH_10,
  ...VERIFIED_RANGE_BATCH_11,
  ...VERIFIED_RANGE_BATCH_12,
  ...VERIFIED_RANGE_BATCH_13,
  ...VERIFIED_RANGE_BATCH_14,
  ...VERIFIED_RANGE_BATCH_15,
  ...VERIFIED_RANGE_BATCH_16,
  ...VERIFIED_RANGE_BATCH_17,
  ...VERIFIED_RANGE_BATCH_18,
  ...VERIFIED_RANGE_BATCH_19,
  ...VERIFIED_RANGE_BATCH_20,
  ...VERIFIED_RANGE_BATCH_21,
  ...VERIFIED_RANGE_BATCH_22,
  ...VERIFIED_RANGE_BATCH_23,
  ...VERIFIED_RANGE_BATCH_24,
  ...VERIFIED_RANGE_BATCH_25,
  ...VERIFIED_RANGE_BATCH_26,
  ...VERIFIED_RANGE_BATCH_27,
  ...VERIFIED_RANGE_BATCH_28,
  ...VERIFIED_RANGE_BATCH_29,
  ...VERIFIED_RANGE_BATCH_30,
  ...VERIFIED_RANGE_BATCH_31,
]

// Keep existing source-of-truth unchanged. Only genuinely new artist/title pairs enter the registry.
const previousKeys = new Set(PREVIOUS_VERIFIED_RANGE_ALL.map(s => s.artist + '\u0000' + s.title))
export const VERIFIED_RANGE_BATCH_32_NEW = VERIFIED_RANGE_BATCH_32.filter(s => !previousKeys.has(s.artist + '\u0000' + s.title))
export const VERIFIED_RANGE_ALL = [...PREVIOUS_VERIFIED_RANGE_ALL, ...VERIFIED_RANGE_BATCH_32_NEW, ...VERIFIED_RANGE_BATCH_33, ...VERIFIED_RANGE_BATCH_34]

