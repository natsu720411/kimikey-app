import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as cheerio from 'cheerio'
import { SONGS } from '../src/songs-ui.js'
import { matchChartEntry, findExactSong } from './ranking-matcher.mjs'


const __filename =
  fileURLToPath(import.meta.url)

const __dirname =
  path.dirname(__filename)

const rootDir =
  path.resolve(__dirname, '..')

const outputPath =
  path.join(
    rootDir,
    'public',
    'popular-songs.json'
  )


// ==========================================
// URL
// ==========================================

const DAM_URL =
  'https://www.clubdam.com/ranking/?version=pc'

const JOYSOUND_URL =
  'https://www.joysound.com/web/karaoke/ranking/all'


// ==========================================
// 表記揺れ対策
// ==========================================

function normalizeText(value) {

  return String(value ?? '')
    .normalize('NFKC')
    .replace(/[！!]/g, '!')
    .replace(/[～〜]/g, '〜')
    .replace(/[・･]/g, '')
    .replace(/\s+/g, '')
    .replace(/[()（）]/g, '')
    .toLowerCase()
}

function createSongSlug(song) {
  const asciiTitle =
    String(song.title)
      .normalize('NFKD')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')

  if (asciiTitle) {
    return `${asciiTitle}-${song.id}`
  }

  return `song-${song.id}`
}


function createSongUrl(song) {
  return `/songs/${createSongSlug(song)}/`
}


// ==========================================
// キミキー収録曲検索
// ==========================================

function findLocalSong(title, artist) {
  return findExactSong(title, artist, SONGS)
}

// ==========================================
// HTML取得
// ==========================================

async function fetchHtml(url) {

  const response =
    await fetch(
      url,
      {
        headers: {
          'User-Agent':
            'Mozilla/5.0 KimiKey Ranking Updater'
        }
      }
    )


  if (!response.ok) {

    throw new Error(
      `${url} : HTTP ${response.status}`
    )
  }


  return response.text()
}


// ==========================================
// DAM解析
// ==========================================

async function fetchDamRanking() {

  const html =
    await fetchHtml(
      DAM_URL
    )

  const $ =
    cheerio.load(html)

  const results = []


  $('a').each(
    (_, element) => {

      const text =
        $(element)
          .text()
          .replace(/\s+/g, ' ')
          .trim()


      const match =
        text.match(
          /^(\d+)\s+(.+?)\s+(.+)$/
        )


      if (!match) {
        return
      }


      const rank =
        Number(match[1])


      if (
        rank < 1 ||
        rank > 100
      ) {
        return
      }


      const fullText =
        match[2] +
        ' ' +
        match[3]


      results.push({
        rank,
        raw:
          fullText,
        source:
          'DAM'
      })

    }
  )


  return results
}


// ==========================================
// JOYSOUND解析
// ==========================================

async function fetchJoysoundRanking() {

  const html =
    await fetchHtml(
      JOYSOUND_URL
    )

  const $ =
    cheerio.load(html)

  const results = []


  $('a').each(
    (_, element) => {

      const text =
        $(element)
          .text()
          .replace(/\s+/g, ' ')
          .trim()


      const rankMatch =
        text.match(
          /^(\d+)\((?:\d+)位\)$/
        )


      if (!rankMatch) {
        return
      }


      const rank =
        Number(rankMatch[1])


      const nextText =
        $(element)
          .next()
          .text()
          .replace(/\s+/g, ' ')
          .trim()


      if (!nextText) {
        return
      }


      results.push({
        rank,
        raw:
          nextText,
        source:
          'JOYSOUND'
      })

    }
  )


  return results
}


// ==========================================
// 収録曲との照合
// ==========================================

function matchRankingEntry(raw, source, rank) {
  return matchChartEntry(raw, source, rank, SONGS)
}

// ==========================================
// メイン
// ==========================================

async function main() {

  console.log(
    '🎤 人気曲ランキング更新開始'
  )


  let dam = []
  let joysound = []


  try {

    dam =
      await fetchDamRanking()

    console.log(
      `DAM取得：${dam.length}件`
    )

  } catch (error) {

    console.error(
      'DAM取得失敗',
      error.message
    )
  }


  try {

    joysound =
      await fetchJoysoundRanking()

    console.log(
      `JOYSOUND取得：${joysound.length}件`
    )

  } catch (error) {

    console.error(
      'JOYSOUND取得失敗',
      error.message
    )
  }


  const matched = []


  for (
    const item of [
      ...dam,
      ...joysound
    ]
  ) {

    const result =
      matchRankingEntry(
        item.raw,
        item.source,
        item.rank
      )


    if (result) {
      matched.push(result)
    }

  }


  // ==========================================
  // 同じ曲をまとめる
  // ==========================================

  const map =
    new Map()


  for (
    const item of matched
  ) {

    const key =
      `${item.artist}|||${item.title}`


    if (
      !map.has(key)
    ) {

      map.set(
        key,
        {
          title:
            item.title,

          artist:
            item.artist,

          damRank:
            null,

          joysoundRank:
            null
        }
      )

    }


    const target =
      map.get(key)


    if (
      item.source ===
      'DAM'
    ) {

      target.damRank =
        item.rank

    }


    if (
      item.source ===
      'JOYSOUND'
    ) {

      target.joysoundRank =
        item.rank

    }

  }


  // ==========================================
  // 総合スコア
  // ==========================================

  const songs =
    [...map.values()]
      .map(
        song => {

          const damScore =
            song.damRank
              ? 101 -
                song.damRank
              : 0


          const joyScore =
            song.joysoundRank
              ? 101 -
                song.joysoundRank
              : 0


          return {
            ...song,

            score:
              damScore +
              joyScore
          }

        }
      )
      .sort(
        (a, b) =>
          b.score -
          a.score
      )
      .slice(
        0,
        10
      )


  // ==========================================
  // 取得失敗時の保険
  // ==========================================

  // Avoid presenting a fabricated top ten with a fresh timestamp when scraping fails.
  // Keep the previous dated snapshot untouched. The published page already marks stale data.
  if (songs.length < 5) {
    console.warn('⚠️ 有効な楽曲照合が5件未満：前回のランキングを維持し、更新日を偽装しません')
    return
  }
  const finalSongs = songs

  const finalSongsWithLinks =
    finalSongs.map(
      song => {
        const localSong =
          findLocalSong(
            song.title,
            song.artist
          )

        return {
          ...song,

          songUrl:
            localSong
              ? createSongUrl(localSong)
              : null
        }
      }
    )


  const data = {

    updatedAt:
      new Date()
        .toISOString(),

    sources: ['DAM','JOYSOUND'].filter(source => finalSongs.some(song => source === 'DAM' ? song.damRank : song.joysoundRank)),
    sourceUrls: { DAM: DAM_URL, JOYSOUND: JOYSOUND_URL },
    matchPolicy: 'exact_artist_and_title',
    isFallback: false,
    matchedRankingCount: songs.length,

    songs:
      finalSongsWithLinks

  }


  fs.writeFileSync(
    outputPath,
    JSON.stringify(
      data,
      null,
      2
    ),
    'utf8'
  )


  console.log(
    `✅ 人気曲${finalSongsWithLinks.length}曲を書き出しました`
  )


  finalSongsWithLinks.forEach(
    (song, index) => {

      console.log(
        `${index + 1}. ${song.title} / ${song.artist}`
      )

    }
  )

}


main()
  .catch(
    error => {

      console.error(
        error
      )

      process.exit(1)

    }
  )