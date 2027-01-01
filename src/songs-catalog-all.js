import { CATALOG_500_SONGS } from './songs-catalog-500.js'
import { CATALOG_500_2_SONGS } from './songs-catalog-500-2.js'
import { TRENDING_SONGS_20261205 } from './songs-trending-20261205.js'
import { VERIFIED_CHART_CATALOG_20261208 } from './songs-chart-picks-20261208.js'
import { KARAOKE_EXPANSION_SONGS } from './songs-karaoke-expansion.js'

import {expandedCatalog} from './expanded-tracks.js'
export const CATALOG_ALL_SONGS = [
  ...CATALOG_500_SONGS,
  ...CATALOG_500_2_SONGS,
  ...TRENDING_SONGS_20261205,
  ...VERIFIED_CHART_CATALOG_20261208,
  ...KARAOKE_EXPANSION_SONGS,
  ...expandedCatalog,
]
