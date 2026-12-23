import test from 'node:test'
import assert from 'node:assert/strict'
import { repairSeoHtml } from '../seo-safe-fixes.js'

const site = 'https://kimikey-app.vercel.app'
const base = '<!doctype html><html><head><title>試験ページ</title>' +
  '<meta name="description" content="役立つ音域情報"></head><body><h1>試験</h1></body></html>'

test('insert canonical only on valid indexable page with title and description', () => {
  const r = repairSeoHtml(base, '/songs/sample-1/')
  assert.match(r.html, /rel="canonical" href="https:\/\/kimikey-app\.vercel\.app\/songs\/sample-1\/"/)
  assert.equal(r.fixes.length, 3)
  assert.match(r.html, /property="og:title" content="試験ページ"/)
  assert.match(r.html, /property="og:description" content="役立つ音域情報"/)
  assert.equal(repairSeoHtml(r.html, '/songs/sample-1/').fixes.length, 0)
})
test('deduplicate identical description and canonical but keep unique originals', () => {
  const original = base.replace('</head>',
    '<meta name="description" content="役立つ音域情報">' +
    '<link rel="canonical" href="' + site + '/test/">' +
    '<link rel="canonical" href="' + site + '/test/"></head>')
  const r = repairSeoHtml(original, '/test/')
  assert.equal((r.html.match(/name="description"/g) || []).length, 1)
  assert.equal((r.html.match(/rel="canonical"/g) || []).length, 1)
  assert.equal(r.fixes.length, 2)
})
test('respect existing canonical even if different to self path', () => {
  const other = base.replace('</head>', '<link rel="canonical" href="' + site + '/original/"></head>')
  const r = repairSeoHtml(other, '/copy/')
  assert.equal(r.html, other)
  assert.equal(r.fixes.length, 0)
})
test('skip canonical for noindex documents', () => {
  const noindex = base.replace('</head>', '<meta name="robots" content="noindex, follow"></head>')
  assert.equal(repairSeoHtml(noindex, '/unused/').html, noindex)
})
test('fill missing description only from an existing OG description', () => {
  const source = '<html><head><title>紹介</title><meta property="og:description" content="実際の説明"></head></html>'
  const r = repairSeoHtml(source, '/guide/')
  assert.match(r.html, /name="description" content="実際の説明"/)
  assert.equal(r.fixes.length, 2)
})
test('conflicting canonical or descriptions never overwritten automatically', () => {
  const conflict = base.replace('</head>',
    '<link rel="canonical" href="' + site + '/a/">' +
    '<link rel="canonical" href="' + site + '/b/"></head>')
  const r = repairSeoHtml(conflict, '/abc/')
  assert.equal(r.html, conflict)
  assert.equal(r.warnings.length, 1)
})

import { normalizeSearchText, matchesSearch, songSearchValue } from "../../src/song-search.js"

test('song search matches hiragana and half-width katakana', () => {
  assert.equal(normalizeSearchText('ﾊｯﾋﾟｰ・バースデー'), normalizeSearchText('はっぴーばーすでー'))
  assert.equal(matchesSearch('カラオケ 音域', 'からおけ 音域'), true)
  assert.equal(matchesSearch('カラオケ', 'ピアノ'), false)
})
test('known title aliases are scoped to their actual artist and song', () => {
  assert.equal(matchesSearch(songSearchValue({title:'絆ノ奇跡',artist:'MAN WITH A MISSION × milet'}),'絆の奇跡'),true)
  assert.equal(matchesSearch(songSearchValue({title:'HAPPY BIRTHDAY',artist:'back number'}),'はっぴーばーすでー'),true)
  assert.equal(matchesSearch(songSearchValue({title:'HAPPY BIRTHDAY',artist:'Other'}),'はっぴーばーすでー'),false)
})

test('song share metadata preserves existing values and skips alternate canonical', () => {
  const source = base.replace('</head>', '<link rel="canonical" href="' + site + '/songs/test/"><meta property="og:title" content="既存タイトル"></head>')
  const result = repairSeoHtml(source, '/songs/test/')
  assert.match(result.html, /og:title" content="既存タイトル"/)
  assert.match(result.html, /og:description" content="役立つ音域情報"/)
  assert.equal(result.fixes.length, 1)
  assert.equal(repairSeoHtml(result.html, '/songs/test/').fixes.length, 0)
  assert.equal(repairSeoHtml(source, '/songs/other/').html, source)
})
