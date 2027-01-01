import {updatePracticePicks} from './practice-picks-panel.js'
import {renderOriginalKeyPanel} from './original-key-panel.js'
import {registerDetails} from './range-registers.js'
import './style.css'
import { initKaraokeExtras } from './karaoke-extras.js'
import { initKaraokeSuperpowers } from './karaoke-superpowers.js'
import {validateManualRanges} from './manual-range.js'
import {PRACTICE_STEPS,loadChallenge,completeChallengeDay,canCompleteChallenge,resetChallenge} from './practice-challenge.js'
import { loadKaraokeNotes, saveKaraokeNote, removeKaraokeNote, karaokeNotesCsv } from './karaoke-notes.js'
import {
  calculateSongKey,
  formatKeyShift,
  getSongStars,
  getSongLowMidi,
  getSongHighMidi,
} from './song-key-utils.js'
import {
  RANGE_STORAGE_KEY,
  saveRangeData as saveRangeDataToStorage,
  loadRangeData as loadRangeDataFromStorage,
  updateSavedRangeDisplay as updateSavedRangeDisplayFromStorage,
} from './range-storage.js'
import { initSongSearch } from './song-search.js'
import { pickResumeSong } from './revisit-experience.js'
import { RANGE_PRESETS, createRangeComparison, formatKaraokeKey } from './ui-vocal-range.js'
import {
  midiToFrequency,
  frequencyToMidi,
  frequencyToCents,
  calculateRms,
  yinPitchDetection,
  getSmoothedFrequency,
  frequencyHistory,
  estimatePitchConfidence,
  pitchQualityFeedback,
} from './pitch-detection.js'
import {
  createMicrophoneInput,
  releaseMicrophoneInput,
} from './microphone.js'
import {
  createPianoSampler,
  playTone as playPianoTone,
  initPiano,
  highlightCurrentNote,
  clearCurrentNote,
} from './piano.js'

// Defer the ~2,000-song catalog until after the first paint to keep microphone controls responsive.
let SONGS = []
let catalogInitialization = null

function playTone(frequency) {
  return playPianoTone(frequency, { frequencyToMidi, midiToNoteName })
}

// ==========================================
// 基本設定
// ==========================================

const app = document.querySelector('#app')

const NOTE_NAMES = [
  'C', 'C#', 'D', 'D#', 'E', 'F',
  'F#', 'G', 'G#', 'A', 'A#', 'B'
]

const START_MIDI = 36
const END_MIDI = 96

// 一瞬の物音を音域として記録しにくくする
const REQUIRED_STABLE_TIME = 400
const MAX_CENT_DEVIATION = 30
const HISTORY_SIZE = 5

const GRAPH_SECONDS = 6
const GRAPH_RANGE = 6

// 一瞬の雑音を無視
const VOICE_CONFIRM_TIME = 180
const MAX_RAW_JUMP_SEMITONES = 1.5

// 初期マイク感度
let micThreshold = 0.016


// ==========================================
// 音程変換
// ==========================================

function midiToNoteName(midi) {
  const name =
    NOTE_NAMES[((midi % 12) + 12) % 12]

  const octave =
    Math.floor(midi / 12) - 1

  return `${name}${octave}`
}

function isBlackKey(midi) {
  return [1, 3, 6, 8, 10].includes(((midi % 12) + 12) % 12)
}

function getSongPageHref(song) {
  const asciiTitle =
    String(song.title)
      .normalize('NFKD')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')

  const slug =
    asciiTitle
      ? `${asciiTitle}-${song.id}`
      : `song-${song.id}`

  return `/songs/${slug}/`
}

// ==========================================
// ピアノ鍵盤
// ==========================================

const keys = []

for (
  let midi = START_MIDI;
  midi <= END_MIDI;
  midi++
) {
  keys.push({
    midi,
    name: midiToNoteName(midi),
    frequency: midiToFrequency(midi),
    black: isBlackKey(midi)
  })
}

const manualPitchOptions = '<option value="">未設定</option>' + keys.map(key=>`<option value="${key.midi}">${key.name}</option>`).join('')

const whiteKeys =
  keys.filter(
    key => !key.black
  )

const blackKeys =
  keys.filter(
    key => key.black
  )


// ==========================================
// HTML
// ==========================================

app.innerHTML = `
<main class="container">

  <header class="app-header">

    <h1>🎤 キミキー</h1>

    <p class="subtitle">
      無料で声の音域を測定・歌いやすいJ-POPとキーをチェック
    </p>

  </header>

  <section id="getting-started" class="getting-started start-hero" aria-labelledby="gettingStartedTitle">
    <p class="hero-eyebrow">キミキー ｜ 無料・インストール不要</p>
    <h2 id="gettingStartedTitle">あなたの声に合う曲とキーを見つけよう</h2>
    <p class="hero-lead">声の高さを測る、または好きな曲を探す。やりたいことからすぐに始められます。</p>
    <div class="hero-entry-grid">
      <div class="hero-entry hero-measure">
        <span class="hero-icon" aria-hidden="true">🎤</span>
        <strong>自分の声を測る</strong>
        <p>マイクで最低音・最高音を測定。おすすめの曲とキーを調べよう。</p>
        <button id="quickMeasureButton" type="button" class="quick-measure-button">✨ かんたん音域測定（12秒）</button>
        <small>録音ファイルは送信しません</small>
      </div>
      <div class="hero-entry hero-find">
        <span class="hero-icon" aria-hidden="true">🔎</span>
        <strong>歌いたい曲を探す</strong>
        <p>曲名・アーティストから音域を確認。測定前でも検索できます。</p>
        <form id="heroSongSearchForm" class="hero-search-form" role="search">
          <label class="visually-hidden" for="heroSongSearchInput">歌いたい曲やアーティスト</label>
          <input id="heroSongSearchInput" type="search" autocomplete="off" placeholder="例：Lemon、米津玄師" enterkeyhint="search">
          <button type="submit">検索</button>
        </form>
        <button id="heroFocusSongSearch" class="hero-search-more" type="button">条件から曲を探す →</button>
      </div>
    </div>
    <div class="hero-steps" aria-label="音域診断の流れ">
      <span>① 声を測る</span><span aria-hidden="true">›</span><span>② 曲を選ぶ</span><span aria-hidden="true">›</span><span>③ おすすめキーを確認</span>
    </div>
    <details class="preset-disclosure" id="familiar">
      <summary>普段歌える曲から自分に合う曲を探す</summary>
      <p role="status">曲データを準備中…</p>
    </details>
    <details class="preset-disclosure" id="rangePresetPanel">
      <summary>マイクなしでお試し（参考声域プリセット）</summary>
      <p>実測の代わりに仮の音域を設定して、曲やキーの診断を体験できます。性別・声域の目安は個人差が大きいため、実際の声域を表すものではありません。保存済みの実測結果は上書きしません。</p>
      <div class="preset-grid" role="group" aria-label="参考声域を選ぶ">
        <button type="button" data-range-preset="male-low">男性・低め</button>
        <button type="button" data-range-preset="male-mid">男性・平均</button>
        <button type="button" data-range-preset="female-mid">女性・平均</button>
        <button type="button" data-range-preset="female-high">女性・高め</button>
      </div>
      <p id="presetStatus" class="preset-status" role="status" aria-live="polite">選ぶと、体験用の音域を一時的に適用します。</p>
      <button id="clearSampleRange" class="preset-restore" type="button" hidden>体験を終了・保存済み音域に戻す</button>
    </details>
    <p class="quick-measure-help">測定は低い声から高い声まで、無理のない範囲で「あー」と発声してください。</p>
    <button id="micButton" class="main-button top-mic-button secondary-mic-button" type="button">🎤 マイクだけ開始</button>
  </section>


  <section id="resumeSongCard" class="resume-song-card hidden" aria-labelledby="resumeSongHeading">
    <div>
      <span class="resume-kicker">前回の続きから再開</span>
      <h2 id="resumeSongHeading">前回調べた曲</h2>
      <strong id="resumeSongName"></strong>
      <p id="resumeSongDetail"></p>
    </div>
    <div class="resume-actions">
      <button id="resumeSongButton" type="button">この曲のキーを確認</button>
      <button id="resumeFindSongs" type="button">別の曲を探す</button>
    </div>
    <small>履歴と保存キーはこの端末内だけに保存されます。</small>
  </section>

  <!-- 現在の音 -->

  <section class="pitch-card">

    <div
      id="noteDisplay"
      class="note-display"
    >
      ---
    </div>

    <div
      id="frequencyDisplay"
      class="frequency-display"
    >
      --- Hz
    </div>


    <div class="pitch-guide">

      <span>低い</span>

      <div class="pitch-meter">

        <div class="center-line"></div>

        <div
          id="pitchIndicator"
          class="pitch-indicator"
        ></div>

      </div>

      <span>高い</span>

    </div>


    <div
      id="pitchMessage"
      class="pitch-message"
    >
      マイクを開始してください
    </div>

  </section>


  <!-- ピッチ練習 -->

<details
  id="pitchPracticePanel"
  class="collapsible-panel"
>
    <summary>🎯 ピッチ練習 <span>タップして表示</span></summary>
  <section class="practice-card">

    <div class="practice-top">

      <div>

        <div class="practice-title">
          🎯 ピッチ練習
        </div>

        <div class="practice-subtitle">
          練習モードON後、鍵盤を押して目標音を設定
        </div>

      </div>


      <button
        id="practiceButton"
        class="practice-button"
      >
        練習モード OFF
      </button>

    </div>


    <div class="practice-result">

      <div class="practice-item">
        <span>目標</span>
        <strong id="targetNote">---</strong>
      </div>

      <div class="practice-item">
        <span>現在</span>
        <strong id="practiceCurrentNote">---</strong>
      </div>

      <div class="practice-item">
        <span>差</span>
        <strong id="practiceCents">---</strong>
      </div>

    </div>


    <div
      id="practiceFeedback"
      class="practice-feedback"
    >
      練習モードをONにしてください
    </div>

  </section>
  </details>

  <!-- 自分のペースで続ける7日間の音程練習 -->
  <details id="pitchChallengePanel" class="collapsible-panel pitch-challenge-panel">
    <summary>📅 7日間の音程練習チャレンジ <span>進捗を見る</span></summary>
    <section class="pitch-challenge-card" aria-labelledby="pitchChallengeHeading">
      <h2 id="pitchChallengeHeading">7日間・音程安定チャレンジ</h2>
      <p>無理のない高さで、1日数分の音程練習。練習した日に自分で記録します。録音データは保存しません。</p>
      <progress id="pitchChallengeProgress" value="0" max="7" aria-label="練習達成日数"></progress>
      <p id="pitchChallengeCount">0 / 7日完了</p>
      <h3 id="pitchChallengeTask">Day 1：好きな音を1つ伸ばす</h3>
      <p id="pitchChallengeDescription"></p>
      <div class="pitch-challenge-actions">
        <button id="pitchChallengeOpenPractice" type="button">ピッチ練習を開く</button>
        <button id="pitchChallengeComplete" type="button">今日の練習を記録する</button>
        <button id="pitchChallengeReset" type="button">進捗をリセット</button>
      </div>
      <p id="pitchChallengeFeedback" role="status" aria-live="polite">練習後に記録してください（端末の日付で1日1回）。</p>
    </section>
  </details>

  <!-- 音程グラフ -->

  <details class="collapsible-panel">
    <summary>〰️ 声の音程 <span>タップして表示</span></summary>
  <section class="pitch-graph-card">

    <div class="graph-header">

      <div>

        <div class="graph-title">
          〰️ 声の音程
        </div>

        <div class="graph-description">
          縦が音の高さ・横が時間です
        </div>

      </div>


      <div
        id="graphCurrentNote"
        class="graph-current-note"
      >
        ---
      </div>

    </div>


    <div class="graph-wrapper">

      <canvas
        id="pitchCanvas"
      ></canvas>

    </div>


    <div class="graph-bottom">
      <span>← 6秒前</span>
      <span>現在 →</span>
    </div>

  </section>
  </details>

  <!-- マイク -->

  <details class="collapsible-panel">
    <summary>🎤 マイク入力 <span>タップして表示</span></summary>
  <section class="microphone-card">

    <div class="mic-title">
      🎤 マイク入力
    </div>


    <div class="volume-label-row">
      <span>入力音量</span>
      <span id="volumePercent">0%</span>
    </div>


    <div class="volume-meter">

      <div
        id="volumeBar"
        class="volume-bar"
      ></div>

    </div>


    <div class="sensitivity-row">

      <span>感度</span>

      <input
        id="sensitivitySlider"
        type="range"
        min="1"
        max="10"
        value="5"
        step="1"
      >

      <span id="sensitivityValue">
        5
      </span>

    </div>


    <p class="mic-help">
      周囲の音を拾いすぎる場合は感度を下げてください。
      スマホでは4〜5がおすすめです
    </p>
    <label class="mic-quality-toggle">
      <input type="checkbox" id="noiseReductionToggle" checked>
      ノイズ軽減を使う（騒がしい場所向け）
    </label>
    <p class="mic-help">静かな部屋で音程が不安定な場合はオフにしてください。変更は次のマイク開始時から反映します。</p>
    <output id="pitchQualityStatus" role="status" aria-live="polite" class="pitch-quality-status">音程の安定度はマイク開始後に表示します</output>

  </section>
  </details>

  <!-- 音の認定 -->

  <section class="stable-card">

    <div class="stable-title">
      音の認定
    </div>


    <div class="stable-bar">

      <div
        id="stableProgress"
        class="stable-progress"
      ></div>

    </div>


    <div
      id="stableText"
      class="stable-text"
    >
      音域測定を開始すると認定ゲージが動きます
    </div>

  </section>


  <!-- オクターブ -->

  <div class="octave-buttons">

    ${[2, 3, 4, 5, 6, 7]
      .map(
        octave => `
          <button
            class="octave-button"
            data-octave="${octave}"
          >
            C${octave}
          </button>
        `
      )
      .join('')}

  </div>


  <!-- ピアノ -->

  <p class="keyboard-scroll-hint">↔ 鍵盤は左右にスワイプできます</p>
  <section class="keyboard-section">

    <div
      id="keyboard"
      class="keyboard"
    >

      <div class="white-keys">

        ${whiteKeys
          .map(
            key => `
              <button
                class="piano-key white-key"
                data-midi="${key.midi}"
                data-frequency="${key.frequency}"
              >
                <span>
                  ${key.name}
                </span>
              </button>
            `
          )
          .join('')}

      </div>


      <div class="black-keys">

        ${blackKeys
          .map(
            key => {

              const previousWhites =
                keys.filter(
                  k =>
                    k.midi < key.midi &&
                    !k.black
                ).length

              const leftPercent =
                (
                  previousWhites /
                  whiteKeys.length
                ) *
                100

              return `
                <button
                  class="piano-key black-key"
                  data-midi="${key.midi}"
                  data-frequency="${key.frequency}"
                  style="left:${leftPercent}%"
                >
                  <span>
                    ${key.name}
                  </span>
                </button>
              `
            }
          )
          .join('')}

      </div>

    </div>

  </section>


  <div class="range-legend">

    <span>
      <i class="legend-comfort"></i>
      快適
    </span>

    <span>
      <i class="legend-limit"></i>
      出せる
    </span>

    <span>
      <i class="legend-edge"></i>
      限界
    </span>

  </div>


  <!-- 音域 -->

  <section class="range-measure-section">

    <h2>
      🎤 あなたの音域
    </h2>

    <p class="range-description">
      2種類の音域を測ると、曲とキーの判定がより正確になります
    </p>


    <button
      id="limitRangeButton"
      class="range-button"
    >
      🔥 限界音域を測定
    </button>

    <p class="button-description">
      頑張れば出せる範囲
    </p>


    <button
      id="comfortRangeButton"
      class="comfort-range-button"
    >
      😊 快適音域を測定
    </button>

    <p class="button-description">
      無理なく安定して歌える範囲
    </p>

  </section>


  <!-- マイクを使わない音域登録 -->
  <details id="manualRangePanel" class="collapsible-panel">
    <summary>⌨️ マイクなしで音域を手入力 <span>タップして開く</span></summary>
    <section class="manual-range-card" aria-labelledby="manualRangeHeading">
      <h2 id="manualRangeHeading">音域の手入力</h2>
      <p>音名が分かる場合に入力できます。登録すると以前の音域を上書きします。分からない場合はマイク測定をご利用ください。</p>
      <div class="manual-range-grid">
        <label>限界音域・最低音<select id="manualLimitLow">${manualPitchOptions}</select></label>
        <label>限界音域・最高音<select id="manualLimitHigh">${manualPitchOptions}</select></label>
        <label>快適音域・最低音<select id="manualComfortLow">${manualPitchOptions}</select></label>
        <label>快適音域・最高音<select id="manualComfortHigh">${manualPitchOptions}</select></label>
      </div>
      <button id="applyManualRange" type="button">この音域を保存しておすすめ曲を見る</button>
      <p id="manualRangeFeedback" role="status" aria-live="polite">最低音と最高音をセットで入力してください。どちらか一方の音域だけでも登録できます。</p>
    </section>
  </details>

  <!-- 測定結果 -->

  <section class="range-card range-card-double">

    <div class="range-group limit-group">

      <div class="range-label">
        🔥 限界音域
      </div>

      <div class="range-values">

        <strong id="limitLowestNote">
          ---
        </strong>

        <span>〜</span>

        <strong id="limitHighestNote">
          ---
        </strong>

      </div>

      <p>
        頑張れば出せる範囲
      </p>

    </div>


    <div class="range-group comfort-group">

      <div class="range-label">
        😊 快適音域
      </div>

      <div class="range-values">

        <strong id="comfortLowestNote">
          ---
        </strong>

        <span>〜</span>

        <strong id="comfortHighestNote">
          ---
        </strong>

      </div>

      <p>
        無理なく安定して歌える範囲
      </p>

    </div>

  </section>

  <section id="resultSummaryCard" class="result-summary-card hidden" aria-live="polite">
    <div class="result-summary-head">
      <div>
        <span class="result-summary-kicker">測定結果</span>
        <h2>🎤 あなたの音域まとめ</h2>
      </div>
      <button id="shareRangeResult" class="share-result-button" type="button">共有</button>
    </div>

    <div class="result-summary-range">
      <strong id="resultRangeText">---</strong>
      <span id="resultRangeType">---</span>
    </div>

    <div class="result-summary-grid">
      <div><span>音域幅</span><strong id="resultRangeWidth">---</strong></div>
      <div><span>中心音</span><strong id="resultCenterNote">---</strong></div>
      <div><span>目安</span><strong id="resultRangeLevel">---</strong></div>
    </div>

    <p id="resultSummaryMessage" class="result-summary-message"></p>

    <div class="result-next-actions">
      <button id="scrollToRecommendations" type="button">おすすめ曲を見る</button>
      <button id="scrollToSongSearch" type="button">曲を検索する</button>
    </div>

    <p id="shareResultFeedback" class="share-result-feedback" aria-live="polite"></p>
  </section>


  <button
    id="resetRange"
    class="reset-button"
  >
    音域をリセット
  </button>


  <!-- おすすめ曲 -->

  <section class="song-section">

    <div class="section-heading">

      <span class="section-icon">
        🎵
      </span>

      <div>

        <h2>
          あなたへのおすすめ5曲
        </h2>

        <p>
          あなたの音域に合う曲を紹介します
        </p>

      </div>

    </div>


    <div
      id="rangeRequired"
      class="range-required"
    >
      まず音域を測定してください
    </div>


    <div
      id="recommendations"
      class="recommendations"
    ></div>

    <button id="moreRecommendationsButton" class="more-recommendations-button hidden" type="button">
      おすすめをもっと見る
    </button>

  </section>

  <section class="song-section original-key-panel" aria-labelledby="originalKeyTitle">
    <div class="section-heading"><span class="section-icon" aria-hidden="true">🎤</span><div><h2 id="originalKeyTitle">原キーで音域内に収まる曲ランキング</h2><p>確認済みの音域だけで比較します。歌唱難易度そのものの順位ではありません。</p></div></div>
    <p id="originalKeySummary" aria-live="polite">音域を設定するとランキングが表示されます。</p>
    <div id="originalKeyResults" class="fit-song-list"></div>
    <details class="artist-fit-section"><summary>音域が合うアーティストを調べる</summary><p id="artistFitSummary" aria-live="polite"></p><div id="artistFitResults" class="fit-song-list"></div><small>曲の音域の比較であり、歌手本人の声域や歌唱力を推定するものではありません。</small></details>
    <details class="artist-fit-section"><summary>友達との音域比較（端末内のみ）</summary><p>相手の音域を入力すると、共通する音域を確認できます。情報は送信・保存しません。</p><div class="friend-range-fields"><label>最低音<input id="friendLow" placeholder="例：mid1C" maxlength="12"></label><label>最高音<input id="friendHigh" placeholder="例：hiA" maxlength="12"></label></div><button type="button" id="compareFriendRange" class="more-recommendations-button">比較する</button><p id="friendRangeResult" role="status"></p></details>
    <details id="practicePickPanel" class="artist-fit-section"><summary>苦手な音に合わせた練習課題曲（3曲）</summary><p>高音や低音に余裕を作る練習曲を、測定音域と保存した歌唱記録から選びます。歌唱難易度や高音の出現回数は推定しません。</p><label class="practice-pick-label">練習の目的<select id="practicePickGoal"><option value="balanced">上下のバランス</option><option value="high">高音に余裕を持つ</option><option value="low">低音に余裕を持つ</option></select></label><p id="practicePickStatus" aria-live="polite"></p><div id="practicePickResults" class="fit-song-list"></div></details>
    <p><a href="/range-shortlist/">最高音・歌手別の選曲</a> ・ <a href="/original-key-fit/">原キーで歌える曲の探し方・判定基準</a> ・ <a href="/karaoke-key-cross-voice/">男女曲・異なる声域のキー調整</a> ・ <a href="/seasonal-karaoke/">季節・場面別のカラオケ選曲</a> ・ <a href="/tiktok-music-2026/">TikTok年間人気曲2026</a></p>
  </section>
  <section class="song-section personal-song-section" aria-labelledby="personalSongsTitle">
    <div class="section-heading">
      <span class="section-icon" aria-hidden="true">⭐</span>
      <div>
        <h2 id="personalSongsTitle">お気に入り・最近見た曲</h2>
        <p>この端末に保存されます。ログインは不要です。</p>
      </div>
    </div>
    <div class="personal-song-columns">
      <div>
        <h3>⭐ お気に入り</h3>
        <div id="favoriteSongs" class="personal-song-list"></div>
      </div>
      <div>
        <h3>🕘 最近見た曲</h3>
        <div id="recentSongs" class="personal-song-list"></div>
      </div>
    </div>
    <div class="karaoke-saved-section">
      <h3>🎵 マイカラオケ記録</h3>
      <p>曲ごとのキーと「歌えた・高かった・低かった」を保存できます。</p>
      <div class="saved-notes-controls">
        <label>曲名で絞る<input id="savedSongSearch" type="search" autocomplete="off" placeholder="保存した曲名・アーティスト"></label>
        <label>歌った感想<select id="savedSongStatusFilter">
          <option value="">すべて</option><option value="練習中">練習中</option><option value="歌えた">歌えた</option><option value="高かった">高かった</option><option value="低かった">低かった</option>
        </select></label>
      </div>
      <p id="savedRecordCount" class="saved-notes-count" role="status" aria-live="polite"></p>
      <div id="karaokeSavedSongs" class="personal-song-list"></div>
      <button type="button" id="showMoreSavedNotes" class="saved-notes-more" hidden>保存した記録をもっと見る</button>
      <button type="button" id="exportKaraokeNotes" class="karaoke-export-button">記録をCSVで保存</button>
    </div>
    <section class="setlist-card" aria-labelledby="setlistHeading">
      <h3 id="setlistHeading">🎙️ 自分のカラオケセットリスト</h3>
      <p>歌う順番と使用キーをこの端末に保存。お気に入り・記録済みの曲を優先して選べます。</p>
      <div class="setlist-add-row">
        <select id="setlistSongPicker" aria-label="セットリストへ追加する曲"><option>曲一覧を読み込み中...</option></select>
        <button type="button" id="addSetlistSong">セットリストに追加</button>
      </div>
      <div id="setlistSongs" class="setlist-songs"></div>
      <div class="setlist-foot">
        <button type="button" id="exportSetlist">セットリストをCSV保存</button>
      </div>
      <p id="setlistFeedback" role="status" aria-live="polite"></p>
    </section>
  </section>


  <!-- 曲一覧へのリンク -->

  <section class="song-section" aria-labelledby="songBrowseTitle">
    <div class="section-heading">
      <span class="section-icon" aria-hidden="true">🎵</span>
      <div>
        <h2 id="songBrowseTitle">曲を探す</h2>
        <p>曲名が決まっていないときは、気になる一覧から探せます</p>
      </div>
    </div>

    <nav class="song-browse-links" aria-label="曲の種類から探す">
      <a class="song-browse-link" href="/popular/">🔥 今人気の曲</a>
       <a class="song-browse-link" href="/trending-songs-202612/">🆕 2026年12月の人気新曲</a>
      <a class="song-browse-link" href="/songs/">曲別の音域一覧</a>
      <a class="song-browse-link" href="/artists/">アーティスト別</a>
      <a class="song-browse-link" href="/artist-range-guide/">アーティスト別・確認済み音域</a>
      <a class="song-browse-link" href="/guides/narrow-range-songs/">音域が狭い曲</a>
      <a class="song-browse-link" href="/guides/male-songs/">男性向けの曲</a>
      <a class="song-browse-link" href="/guides/female-songs/">女性向けの曲</a>
      <a class="song-browse-link" href="/guides/low-voice-songs/">低音向けの曲</a>
      <a class="song-browse-link" href="/guides/high-note-songs/">高音向けの曲</a>
      <a class="song-browse-link" href="/chart-picks-202612/">今週のチャートから曲を探す</a>
      <a class="song-browse-link" href="/karaoke-gear-guide/">歌の練習・機材選びガイド</a>
    </nav>
    <div class="popular-search-entrances" aria-label="検索でよく調べられる曲と音域">
      <strong>よく調べられている音域</strong>
      <div class="popular-search-entrance-links">
        <a href="/songs/happy-birthday-41/">back number「HAPPY BIRTHDAY（ハッピーバースデー）」の音域</a>
        <a href="/songs/song-446/">Vaundy「花占い」の音域</a>
        <a href="/hia-frequency/">hiAは何Hz？（440Hz）</a>
      </div>
    </div>
    </section>
      <!-- 歌・音域のお役立ち記事 -->

  <section class="song-section" aria-labelledby="guideArticleTitle">

    <div class="section-heading">

      <span class="section-icon">
        📚
      </span>

      <div>

        <h2 id="guideArticleTitle">
          歌・音域のお役立ち記事
        </h2>

        <p>
          音域測定・曲選び・カラオケのキー調整を分かりやすく解説
        </p>

      </div>

    </div>


    <nav
      class="song-browse-links"
      aria-label="歌と音域のお役立ち記事"
    >
      <a
        class="song-browse-link"
        href="/pitch-training/"
      >
        🎯 音程を合わせる練習
      </a>
            <a
        class="song-browse-link"
        href="/karaoke-pitch-bar/"
      >
        🎤 カラオケの音程バーが合わないとき
      </a>
      <a
        class="song-browse-link"
        href="/vocal-range-check/"
      >
        自分の音域を調べる
      </a>

      <a
        class="song-browse-link"
        href="/karaoke-key-guide/"
      >
        カラオケのキーの合わせ方
      </a>

      <a
        class="song-browse-link"
        href="/song-finder-guide/"
      >
        自分に合う曲の探し方
      </a>

      <a
        class="song-browse-link"
        href="/male-vocal-range/"
      >
        男性の音域の調べ方
      </a>

      <a
        class="song-browse-link"
        href="/female-vocal-range/"
      >
        女性の音域の調べ方
      </a>

      <a
        class="song-browse-link"
        href="/karaoke-high-note-problem/"
      >
        高音が出ないときは？
      </a>

      <a
        class="song-browse-link"
        href="/vocal-range-training/"
      >
        音域を広げるには？
      </a>

      <a
        class="song-browse-link"
        href="/chest-falsetto-difference/"
      >
        地声と裏声の違い
      </a>

      <a
        class="song-browse-link"
        href="/low-voice-karaoke-guide/"
      >
        声が低い人の曲選び
      </a>

    </nav>

 
  </section>


  <section class="song-section smart-discovery-section" aria-labelledby="smartDiscoveryTitle">
    <div class="section-heading"><span class="section-icon">🎲</span><div>
      <h2 id="smartDiscoveryTitle">今日のカラオケ選びをもっと便利に</h2>
      <p>歌ガチャ・持ち歌の一括登録・リリース年代で曲を探す</p>
    </div></div>
    <div class="smart-tool-grid">
      <div class="smart-tool-card">
        <h3>🎲 歌ガチャ</h3>
        <p>音域データのある曲からランダムに提案します。</p>
        <label>リリース年代
          <select id="gachaDecade"><option value="">全年代</option><option value="2020">2020年代</option><option value="2010">2010年代</option><option value="2000">2000年代</option><option value="1990">1990年代</option><option value="1980">1980年代</option></select>
        </label>
        <label class="smart-check"><input id="gachaFit" type="checkbox"> 測定した音域に近い曲のみ</label>
        <button id="gachaSpin" type="button">曲を選んでもらう</button>
        <p id="gachaResult" role="status" aria-live="polite">まだ曲を選んでいません</p>
        <div class="smart-tool-actions"><button id="gachaOpen" type="button" disabled>この曲を診断</button><button id="gachaAdd" type="button" disabled>セットリストに追加</button></div>
      </div>
      <div class="smart-tool-card">
        <h3>📝 持ち歌をまとめて登録</h3>
        <p>1行1曲で、<strong>アーティスト / 曲名</strong>を入力。曲名だけの場合は同名曲がないときのみ登録します。</p>
        <label class="visually-hidden" for="bulkInput">持ち歌一覧</label>
        <textarea id="bulkInput" rows="4" maxlength="8000" placeholder="米津玄師 / Lemon&#10;back number / HAPPY BIRTHDAY"></textarea>
        <button id="bulkPreviewButton" type="button">一致した曲を確認</button>
        <p id="bulkPreviewStatus" role="status" aria-live="polite">登録前に曲名を確認できます。最大40曲。</p>
        <ul id="bulkPreviewList" class="bulk-preview-list"></ul>
        <button id="bulkImportConfirm" type="button" disabled>確認した曲をセットリストに追加</button>
      </div>
    </div>
    <p class="smart-discovery-note">年代はリリース年による区分で、10代・20代の人気ランキングを推測したものではありません。</p>
  </section>

  <!-- 曲検索 -->

  <section class="song-section">

    <div class="section-heading">

      <span class="section-icon">
        🔍
      </span>

      <div>

        <h2>
          歌いたい曲を調べる
        </h2>

        <p>
          曲名またはアーティスト名で検索
        </p>

      </div>

    </div>


    <div class="song-filter-panel" aria-label="曲検索フィルター">
      <label class="filter-chip">
        <input id="filterRangeReady" type="checkbox">
        <span>音域ありのみ</span>
      </label>
      <label class="filter-chip">
        <input id="filterFitsRange" type="checkbox">
        <span>自分の音域に合う</span>
      </label>
      <label class="filter-chip">
        <input id="filterRecentRelease" type="checkbox">
        <span>新曲</span>
      </label>
      <label class="filter-chip">
        <input id="filterSavedOnly" type="checkbox">
        <span>キーを保存した曲</span>
      </label>
      <label class="filter-select-label">
        <span>最高音</span>
        <select id="filterHighNote">
          <option value="">指定なし</option>
          <option value="69">hiA以下</option>
          <option value="71">hiB以下</option>
          <option value="72">hiC以下</option>
          <option value="74">hiD以下</option>
          <option value="76">hiE以下</option>
        </select>
      </label>
      <label class="filter-select-label"><span>発売年代</span><select id="filterReleaseDecade"><option value="">全年代</option><option value="2020">2020年代</option><option value="2010">2010年代</option><option value="2000">2000年代</option><option value="1990">1990年代</option><option value="1980">1980年代</option></select></label>
      <label class="filter-select-label"><span>声区データ</span><select id="filterRegisters"><option value="">指定なし</option><option value="chest">地声上下限あり</option><option value="falsetto">裏声最高音あり</option><option value="unknown">地声・裏声の一部未確認</option></select></label>
      <button id="clearSongFilters" class="clear-filter-button" type="button">条件をクリア</button>
    </div>

    <input
      id="songSearch"
      class="song-search"
      type="search"
      enterkeyhint="search"
      autocomplete="off"
      placeholder="例：Lemon / 米津玄師"
    >

    <p id="songCatalogCount" class="song-catalog-count" role="status" aria-live="polite">曲データを読み込み中です</p>
    <div id="songFilterSummary" class="song-filter-summary"></div>

    <div
      id="songSearchResults"
      class="song-search-results"
    ></div>
    <details id="songRequestPanel" class="song-request-panel">
      <summary>見つからない曲の音域をリクエストする</summary>
      <p>リクエストはGitHubのフォームに送信できます（GitHubログインが必要）。個人情報や録音は記入しないでください。</p>
      <div class="song-request-form">
        <label>曲名<input id="requestSongTitle" type="text" maxlength="120" placeholder="曲名を入力"></label>
        <label>アーティスト<input id="requestSongArtist" type="text" maxlength="120" placeholder="アーティストを入力"></label>
        <button id="sendSongRequest" type="button">GitHubでリクエストを作成</button>
      </div>
      <p id="requestSongFeedback" role="status" aria-live="polite"></p>
    </details>
<div class="popular-songs-block">

<div class="popular-songs-title">
  🔥 今日の人気曲10選
</div>

<p class="popular-songs-description">
  今よく歌われている曲から探せます
</p>

  <div
    id="popularSongs"
    class="song-search-results"
  ></div>

</div>
  </section>


  <!-- 曲診断 -->

  <section
    id="songAnalysisCard"
    class="song-analysis-card hidden"
  >

    <div class="analysis-label">
      曲診断
    </div>

    <p class="analysis-description">選んだ曲が自分の音域に合うか確認できます</p>

    <h2 id="analysisTitle">
      ---
    </h2>

    <div
      id="analysisArtist"
      class="analysis-artist"
    >
      ---
    </div>
    <p id="analysisRangeSource" class="analysis-range-source" aria-live="polite"></p>
    <p id="registerRangeDetails" class="analysis-range-source" aria-live="polite"></p>
    <p id="registerKeyDetails" class="analysis-range-source" aria-live="polite"></p>
    <p id="savedKeySummary" class="saved-key-summary" aria-live="polite">保存済みのキーはありません</p>

    <div id="keyHero" class="key-hero hidden" aria-live="polite">
      <span class="key-hero-kicker">あなたにおすすめのカラオケキー</span>
      <strong id="heroSuggestedKey">---</strong>
      <span id="keyHeroHelp">自分の声域と曲の音域から計算した目安</span>
    </div>

    <section id="smartKeyPanel" class="smart-key-panel hidden" aria-labelledby="smartKeyTitle">
      <h3 id="smartKeyTitle">あなた向けの2つのキー提案</h3>
      <p id="smartKeyExplanation">歌唱記録も参考にキーを提案します。</p>
      <div class="smart-key-options">
        <div><span>🎶 余裕を持って歌う試案</span><strong id="smartComfortKey">---</strong><button id="applySmartComfort" type="button">このキーを記録欄に設定</button></div>
        <div><span>🔥 高音に挑戦する試案</span><strong id="smartChallengeKey">---</strong><button id="applySmartChallenge" type="button">このキーを記録欄に設定</button></div>
      </div>
      <p id="smartKeyChoiceStatus" class="smart-note" role="status" aria-live="polite"></p>
      <p class="smart-note">「高かった」「低かった」などの前回記録は次回の試案に反映されます。実測の歌いやすさを保証するものではありません。</p>
    </section>
    <section id="octavePanel" class="smart-octave-panel hidden" aria-labelledby="octaveTitle">
      <h3 id="octaveTitle">オク下・原曲の高さ・オク上</h3>
      <div id="octaveRows"></div>
      <p id="octaveNote" class="smart-note">オクターブの比較は参考値です。</p>
    </section>
    <section id="itunesMediaPanel" class="itunes-media-panel hidden" aria-labelledby="itunesMediaTitle">
      <h3 id="itunesMediaTitle">🎧 曲のジャケット・正規プレビュー</h3>
      <button id="itunesMediaLoad" type="button">Appleの曲情報を照合して表示</button>
      <div class="itunes-media-flex">
        <img id="itunesArtwork" width="100" height="100" loading="lazy" alt="" hidden>
        <div><audio id="itunesPreview" controls preload="none" hidden></audio>
        <a id="itunesStoreLink" target="_blank" rel="noopener noreferrer" hidden>iTunes Storeで楽曲を見る</a></div>
      </div>
      <p id="itunesMediaStatus" role="status" aria-live="polite">曲が一致した場合のみ提供します。</p>
      <p class="smart-note">試聴・アルバム画像はApple提供のプロモーション素材です。曲の確認用として、iTunes Storeへのリンクと併記します。</p>
    </section>
    <div class="analysis-grid">

      <div>
        <span>原曲音域</span>
        <strong id="originalRange">---</strong>
      </div>

      <div>
        <span>おすすめキー</span>
        <strong
          id="recommendedKey"
          class="key-result"
        >
          ---
        </strong>
      </div>

      <div>
        <span>変更後</span>
        <strong id="shiftedRange">---</strong>
      </div>

    </div>


    <section id="rangeComparison" class="range-comparison hidden" aria-label="声域と曲の音域を同じ目盛りで比較">
      <h3>自分の声域と曲の音域を比較</h3>
      <div class="range-plot-row"><div class="range-plot-label"><strong>自分の声域</strong><span id="userRangeLabel">---</span></div><div class="range-plot-track"><div id="userRangeBar" class="range-plot-fill user-fill"></div></div></div>
      <div class="range-plot-row"><div class="range-plot-label"><strong>曲の音域（キー変更後）</strong><span id="songRangeLabel">---</span></div><div class="range-plot-track"><div id="songRangeBar" class="range-plot-fill song-fill"></div></div></div>
      <div class="range-plot-axis"><span id="rangeAxisLow">---</span><span id="rangeAxisHigh">---</span></div>
      <p id="rangeCompareNote" class="range-compare-note">音域の位置は同じ目盛りで比較しています。</p>
    </section>

    <div
      id="keyJudgement"
      class="key-judgement"
    ></div>
<div class="key-table-section">

  <div class="key-table-title">
    🎼 キー変更表
  </div>

  <p class="key-table-description">
    キーを変えたときの最低音・最高音
  </p>

  <div
    id="keyShiftTable"
    class="key-shift-table"
  ></div>

</div>

    <div class="analysis-actions">
      <button type="button" id="addSelectedToSetlist" class="favorite-song-button">🎙️ セットリストに追加</button>
      <button type="button" id="requestSongRange" class="song-request-button" hidden>この曲の音域登録をリクエスト</button>
      <button type="button" id="submitSongEvidence" class="song-request-button" hidden>この曲の音域情報・訂正を提供する</button>
      <button id="favoriteSelectedSong" class="favorite-song-button" type="button">
        ☆ お気に入りに追加
      </button>
      <a id="openSelectedSongPage" class="open-song-page-button" href="/songs/">
        曲ページを見る
      </a>
      <button id="backToSongSearch" class="back-to-search-button" type="button">🔎 別の曲を検索</button>
    </div>

    <section class="karaoke-record-panel" aria-labelledby="karaokeRecordHeading">
      <h3 id="karaokeRecordHeading">🎶 この曲のカラオケ記録</h3>
      <div class="karaoke-record-controls">
        <label>歌った感想
          <select id="karaokeSongStatus">
            <option value="練習中">練習中</option>
            <option value="歌えた">歌えた</option>
            <option value="高かった">高かった</option>
            <option value="低かった">低かった</option>
          </select>
        </label>
        <label>使ったキー
          <select id="karaokeSongKey">
            ${Array.from({length:13}, (_,i)=>i-6).map(n=>`<option value="${n}">${n===0?'原キー':n>0?'+'+n:n}</option>`).join('')}
          </select>
        </label>
      </div>
      <div class="advanced-record-inputs">
        <label>歌った日<input id="singingDate" type="date"></label>
        <label>カラオケ採点（任意・0〜100）<input id="singingScore" type="number" min="0" max="100" step="0.001" inputmode="decimal" placeholder="例：88.5"></label>
        <label class="advanced-memo-label">練習メモ（任意・240文字）
          <textarea id="singingMemo" rows="2" maxlength="240" placeholder="サビが高い、キー-2は歌いやすかった等"></textarea>
        </label>
      </div>
      <details class="ocr-details"><summary>📷 DAM・JOYSOUNDの採点画像から点数を読み取る</summary>
        <p>画像のOCR処理は端末内で実行します。初回に外部のOCR実行プログラム・日本語データを取得します。誤認識を避けるため、点数を確認してから記録を保存してください。</p>
        <label>採点結果のスクリーンショット<input id="ocrScreenshot" type="file" accept="image/*"></label>
        <button id="ocrReadButton" type="button">画像から点数を読み取る</button>
        <p id="ocrStatus" role="status" aria-live="polite"></p>
      </details>
      <div class="karaoke-record-actions">
        <button id="saveKaraokeSong" type="button">この曲の記録を保存</button>
        <button id="deleteKaraokeSong" type="button">記録を削除</button>
      </div>
      <p id="karaokeSongFeedback" role="status" aria-live="polite">この端末だけに保存されます。</p>
      <p id="advancedSaveFeedback" role="status" aria-live="polite"></p>
      <h4>過去の歌唱履歴（最新10件）</h4>
      <div id="advancedHistory" class="advanced-history-list">記録はありません</div>
    </section>
    <button
      id="practiceSongKey"
      class="song-practice-button"
    >
      🎹 このキーで最高音を練習
    </button>

  </section>


  <footer
    style="
      margin:30px 0 15px;
      text-align:center;
      font-size:12px;
      line-height:1.7;
      color:#777;
    "
  >

    <div>
      楽曲音域・おすすめキーは音域データを基にした目安です。
    </div>

    <div>
      Piano samples: Salamander Grand Piano V3 by Alexander Holm — CC BY 3.0
    </div>

    <div>
      Audio playback powered by Tone.js
    </div>

  </footer>
  <nav class="mobile-quick-nav" aria-label="スマホの主要メニュー">
    <a href="#songSearch"><span aria-hidden="true">🔎</span><strong>曲を探す</strong></a>
    <a href="#getting-started"><span aria-hidden="true">🎤</span><strong>声を測る</strong></a>
    <a href="#personalSongsTitle"><span aria-hidden="true">⭐</span><strong>保存した曲</strong></a>
  </nav>


  <p
    id="status"
    class="status"
  >
    ピアノ音源を読み込んでいます...
  </p>

</main>
`
// ==========================================
// ピッチ練習ページから来た場合
// 自動で練習パネルを開く
// ==========================================

const pitchPracticePanel =
  document.querySelector(
    '#pitchPracticePanel'
  )

function openPitchPracticeFromHash() {

  if (
    window.location.hash !==
    '#pitch-practice'
  ) {
    return
  }

  if (!pitchPracticePanel) {
    return
  }

  pitchPracticePanel.open = true

  requestAnimationFrame(
    () => {
      pitchPracticePanel.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      })
    }
  )
}

openPitchPracticeFromHash()

window.addEventListener(
  'hashchange',
  openPitchPracticeFromHash
)

// ==========================================
// 状態
// ==========================================

let audioContext = null
let analyser = null
let microphone = null
let stream = null

let running = false
let animationId = null

let measuringMode = null

let limitLowestMidi = null
let limitHighestMidi = null

let comfortLowestMidi = null
let comfortHighestMidi = null

let candidateMidi = null
let candidateStartTime = null

const confirmedNotes =
  new Set()

let lastValidPitchTime = 0


let voiceCandidateStart = null
let lastRawMidi = null


let practiceMode = false
let targetMidi = null

let selectedSong = null
let selectedSongAnalysis = null
let smartTools = null

const FAVORITE_STORAGE_KEY = 'kimikey-favorite-songs-v1'
const RECENT_STORAGE_KEY = 'kimikey-recent-songs-v1'
const QUICK_MEASURE_SECONDS = 12
let activeRangePreset = null

let lastPitchAnalysisAt = 0
let lastQualityFeedbackAt = 0
const PITCH_ANALYSIS_INTERVAL_MS = 48
let microphoneStarting = false

let quickMeasurementActive = false
let quickMeasurementTimer = null
let quickMeasurementTick = null
let recommendationDisplayCount = 5

function songIdentity(song) {
  return `${song.artist}\u0000${song.title}`
}

// GA4利用状況の集計。個別の歌声・音域値・曲名・保存記録は送信しない。
function trackUsageEvent(event, parameters = {}) {
  if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
    window.gtag('event', event, parameters)
  }
}

function loadStoredSongKeys(storageKey) {
  try {
    const parsed = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter(value => typeof value === 'string') : []
  } catch {
    return []
  }
}

function saveStoredSongKeys(storageKey, values) {
  localStorage.setItem(storageKey, JSON.stringify(values))
}

function findSongByIdentity(identity) {
  return SONGS.find(song => songIdentity(song) === identity) ?? null
}

let resumeSong = null
const hadSavedDataOnEntry =
  loadStoredSongKeys(RECENT_STORAGE_KEY).length > 0 ||
  loadStoredSongKeys(FAVORITE_STORAGE_KEY).length > 0 ||
  Object.keys(loadKaraokeNotes()).length > 0
let reportedSavedContext = false

function renderResumeSong() {
  const card = document.querySelector('#resumeSongCard')
  if (!card) return
  const candidate = pickResumeSong(
    loadStoredSongKeys(RECENT_STORAGE_KEY),
    getFavoriteKeys(),
    loadKaraokeNotes(),
    SONGS,
  )
  resumeSong = candidate?.song ?? null
  card.classList.toggle('hidden', !resumeSong)
  if (!resumeSong) return
  document.querySelector('#resumeSongName').textContent = resumeSong.title
  document.querySelector('#resumeSongHeading').textContent = resumeSong.artist + 'の曲をもう一度'
  document.querySelector('#resumeSongDetail').textContent = candidate.note
    ? candidate.note.status + ' ・ 前回のキー ' + formatKaraokeKey(candidate.note.keyShift)
    : '前回チェックした曲の音域とキーを再確認できます'
  if (hadSavedDataOnEntry && !reportedSavedContext) {
    reportedSavedContext = true
    trackUsageEvent('returning_saved_context', {stored_data_present:'yes'})
  }
}

function getFavoriteKeys() {
  return loadStoredSongKeys(FAVORITE_STORAGE_KEY)
}

function isFavoriteSong(song) {
  return getFavoriteKeys().includes(songIdentity(song))
}

function toggleFavoriteSong(song) {
  const identity = songIdentity(song)
  const current = getFavoriteKeys()
  const next = current.includes(identity)
    ? current.filter(value => value !== identity)
    : [identity, ...current].slice(0, 50)

  saveStoredSongKeys(FAVORITE_STORAGE_KEY, next)
  renderPersonalSongs()
  updateSelectedSongActions()
  karaokeExtras.refresh()
}

function addRecentSong(song) {
  const identity = songIdentity(song)
  const current = loadStoredSongKeys(RECENT_STORAGE_KEY)
  const next = [identity, ...current.filter(value => value !== identity)].slice(0, 12)
  saveStoredSongKeys(RECENT_STORAGE_KEY, next)
  renderPersonalSongs()
  karaokeExtras.refresh()
}

function createPersonalSongButton(song, favorite = false) {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'personal-song-item'
  button.innerHTML = `
    <span><strong>${song.title}</strong><small>${song.artist}</small></span>
    <span aria-hidden="true">${favorite ? '★' : '›'}</span>
  `
  button.addEventListener('click', () => {
    trackUsageEvent('saved_song_reopened',{saved_area:favorite?'favorites':'recent'})
    showSongAnalysis(song)
  })
  return button
}

function showKaraokeNoteForm(song) {
  const notes = loadKaraokeNotes()
  const saved = notes[songIdentity(song)]
  const status = document.querySelector('#karaokeSongStatus')
  const shift = document.querySelector('#karaokeSongKey')
  const feedback = document.querySelector('#karaokeSongFeedback')
  if (!status || !shift) return
  status.value = saved?.status || '練習中'
  const proposed = hasAnyRange()
    ? calculateSongKey(song, {limitLowestMidi,limitHighestMidi,comfortLowestMidi,comfortHighestMidi})?.shift
    : null
  const suggested = Number.isInteger(proposed) ? proposed : 0
  shift.value = String(saved?.keyShift ?? suggested)
  const savedSummary = document.querySelector('#savedKeySummary')
  if (savedSummary) savedSummary.textContent = saved
    ? '前回の記録：' + saved.status + ' ・ キー ' + formatKaraokeKey(saved.keyShift)
    : 'まだキーの保存記録はありません'
  if (feedback) feedback.textContent = saved
    ? '前回の記録を読み込みました'
    : 'この端末だけに保存されます。'
}

let savedNotesVisible = 8
function renderKaraokeSavedSongs() {
  const container = document.querySelector('#karaokeSavedSongs')
  if (!container) return
  const searchText = String(document.querySelector('#savedSongSearch')?.value ?? '')
    .normalize('NFKC').toLocaleLowerCase('ja').trim()
  const filterStatus = document.querySelector('#savedSongStatusFilter')?.value ?? ''
  const notes = Object.entries(loadKaraokeNotes())
    .map(([id,note])=>({id,note,song:findSongByIdentity(id)}))
    .filter(x=>Boolean(x.song))
    .sort((a,b)=>b.note.updatedAt-a.note.updatedAt)
    .filter(({song,note})=>
      (!filterStatus || note.status === filterStatus) &&
      (!searchText || (song.artist+' '+song.title).normalize('NFKC').toLocaleLowerCase('ja').includes(searchText))
    )
  container.replaceChildren()
  for (const {song,note} of notes.slice(0,savedNotesVisible)) {
    const btn = document.createElement('button')
    btn.className='personal-song-item'
    btn.type='button'
    const text=document.createElement('span')
    const name=document.createElement('strong')
    name.textContent=song.title
    const detail=document.createElement('small')
    detail.textContent=song.artist+' ・ '+note.status+' ・ キー '+formatKaraokeKey(note.keyShift)
    text.append(name,detail)
    btn.append(text,'›')
    btn.addEventListener('click',()=>{
      trackUsageEvent('saved_song_reopened',{saved_area:'karaoke_note'})
      showSongAnalysis(song)
    })
    container.appendChild(btn)
  }
  if (!notes.length) {
    const empty=document.createElement('p')
    empty.className='personal-empty'
    empty.textContent=searchText || filterStatus
      ? '条件に合う保存記録はありません。条件を変えてください。'
      : '曲診断からキーと歌った感想を保存できます'
    container.appendChild(empty)
  }
  const count=document.querySelector('#savedRecordCount')
  if(count)count.textContent=notes.length+'件の保存記録'
  const more=document.querySelector('#showMoreSavedNotes')
  if(more){
    more.hidden=notes.length<=savedNotesVisible
    more.textContent='さらに表示（'+Math.min(savedNotesVisible,notes.length)+' / '+notes.length+'件）'
  }
}
for (const selector of ['#savedSongSearch','#savedSongStatusFilter']) {
  document.querySelector(selector)?.addEventListener(selector.includes('Search')?'input':'change',()=>{
    savedNotesVisible=8
    renderKaraokeSavedSongs()
  })
}
document.querySelector('#showMoreSavedNotes')?.addEventListener('click',()=>{
  savedNotesVisible+=20
  renderKaraokeSavedSongs()
})

function renderPersonalSongs() {
  const favoriteContainer = document.querySelector('#favoriteSongs')
  const recentContainer = document.querySelector('#recentSongs')
  if (!favoriteContainer || !recentContainer) return

  const favoriteSongs = getFavoriteKeys()
    .map(findSongByIdentity)
    .filter(Boolean)
    .slice(0, 6)

  const recentSongs = loadStoredSongKeys(RECENT_STORAGE_KEY)
    .map(findSongByIdentity)
    .filter(Boolean)
    .slice(0, 6)

  favoriteContainer.innerHTML = ''
  recentContainer.innerHTML = ''

  if (favoriteSongs.length === 0) {
    favoriteContainer.innerHTML = '<p class="personal-empty">曲診断から☆を押すと保存できます</p>'
  } else {
    favoriteSongs.forEach(song => favoriteContainer.appendChild(createPersonalSongButton(song, true)))
  }

  if (recentSongs.length === 0) {
    recentContainer.innerHTML = '<p class="personal-empty">調べた曲がここに残ります</p>'
  } else {
    recentSongs.forEach(song => recentContainer.appendChild(createPersonalSongButton(song)))
  }
  renderKaraokeSavedSongs()
  renderResumeSong()
}

function updateSelectedSongActions() {
  const favoriteButton = document.querySelector('#favoriteSelectedSong')
  const pageLink = document.querySelector('#openSelectedSongPage')
  if (!favoriteButton || !pageLink) return

  if (!selectedSong) {
    favoriteButton.disabled = true
    favoriteButton.textContent = '☆ お気に入りに追加'
    pageLink.href = '/songs/'
    return
  }

  favoriteButton.disabled = false
  favoriteButton.textContent = isFavoriteSong(selectedSong)
    ? '★ お気に入り済み'
    : '☆ お気に入りに追加'
  favoriteButton.classList.toggle('active', isFavoriteSong(selectedSong))
  pageLink.href = getSongPageHref(selectedSong)
}

function getRangeForSummary() {
  if (hasComfortRange()) {
    return {
      low: comfortLowestMidi,
      high: comfortHighestMidi,
      label: '快適音域',
    }
  }

  if (hasLimitRange()) {
    return {
      low: limitLowestMidi,
      high: limitHighestMidi,
      label: '限界音域',
    }
  }

  return null
}

function getRangeLevel(centerMidi) {
  if (centerMidi < 55) return '低音寄り'
  if (centerMidi < 67) return '中音域'
  return '高音寄り'
}

function renderResultSummary({ scroll = false } = {}) {
  const card = document.querySelector('#resultSummaryCard')
  if (!card) return

  const range = getRangeForSummary()
  if (!range) {
    card.classList.add('hidden')
    return
  }

  const width = range.high - range.low
  const center = Math.round((range.low + range.high) / 2)

  document.querySelector('#resultRangeText').textContent =
    `${midiToNoteName(range.low)} 〜 ${midiToNoteName(range.high)}`
  document.querySelector('#resultRangeType').textContent = activeRangePreset ? '体験用の参考声域' : range.label
  document.querySelector('#resultRangeWidth').textContent =
    `${width}半音（約${(width / 12).toFixed(1)}オクターブ）`
  document.querySelector('#resultCenterNote').textContent = midiToNoteName(center)
  document.querySelector('#resultRangeLevel').textContent = getRangeLevel(center)
  document.querySelector('#resultSummaryMessage').textContent = activeRangePreset
    ? 'これは実測結果ではありません。目安の声域で曲とキーの診断を試しています。正確に選ぶにはマイクで測定してください。'
    : hasComfortRange()
      ? '快適音域を基準に、歌いやすい曲とおすすめキーを探せます。'
      : 'まずはこの音域で曲を探せます。快適音域も測るとキー判定がさらに細かくなります。'

  card.classList.remove('hidden')
  const share = document.querySelector('#shareRangeResult')
  if (share) {
    share.disabled = Boolean(activeRangePreset)
    share.title = activeRangePreset ? '体験用の声域は測定結果として共有できません' : ''
  }

  if (scroll) {
    card.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
}

function buildRangeShareText() {
  const range = getRangeForSummary()
  if (!range) return ''
  const width = range.high - range.low
  return `🎤 キミキーで音域測定！\n${range.label}: ${midiToNoteName(range.low)}〜${midiToNoteName(range.high)}\n音域幅: ${width}半音\nhttps://kimikey-app.vercel.app/`
}

async function createRangeShareImage() {
  const range = getRangeForSummary()
  if (!range) return null

  const canvas = document.createElement('canvas')
  canvas.width = 1200
  canvas.height = 630
  const ctx = canvas.getContext('2d')

  const gradient = ctx.createLinearGradient(0, 0, 1200, 630)
  gradient.addColorStop(0, '#f7f3ff')
  gradient.addColorStop(1, '#eef6ff')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 1200, 630)

  ctx.fillStyle = '#7c4dff'
  ctx.font = '700 42px sans-serif'
  ctx.fillText('🎤 キミキー', 80, 100)

  ctx.fillStyle = '#202026'
  ctx.font = '700 54px sans-serif'
  ctx.fillText('私の音域', 80, 195)

  ctx.font = '700 86px sans-serif'
  ctx.fillText(
    `${midiToNoteName(range.low)} 〜 ${midiToNoteName(range.high)}`,
    80,
    320
  )

  const width = range.high - range.low
  ctx.fillStyle = '#666672'
  ctx.font = '500 34px sans-serif'
  ctx.fillText(`${range.label} ・ ${width}半音（約${(width / 12).toFixed(1)}オクターブ）`, 80, 390)
  ctx.fillText('kimikey-app.vercel.app', 80, 535)

  return await new Promise(resolve => {
    canvas.toBlob(blob => resolve(blob), 'image/png')
  })
}

async function shareRangeResult() {
  const text = buildRangeShareText()
  if (!text) return

  const feedback = document.querySelector('#shareResultFeedback')
  try {
    const blob = await createRangeShareImage()
    const file = blob
      ? new File([blob], 'kimikey-range.png', { type: 'image/png' })
      : null

    if (
      file &&
      navigator.share &&
      navigator.canShare?.({ files: [file] })
    ) {
      await navigator.share({
        title: 'キミキー音域測定結果',
        text,
        files: [file],
      })
      feedback.textContent = '共有メニューを開きました'
      return
    }

    if (navigator.share) {
      await navigator.share({
        title: 'キミキー音域測定結果',
        text,
        url: 'https://kimikey-app.vercel.app/',
      })
      feedback.textContent = '共有メニューを開きました'
      return
    }

    await navigator.clipboard.writeText(text)
    feedback.textContent = '結果をクリップボードにコピーしました'
  } catch (error) {
    if (error?.name === 'AbortError') return
    console.error(error)
    feedback.textContent = '共有できませんでした。もう一度お試しください。'
  }
}

function resetQuickMeasurementUi() {
  quickMeasurementActive = false
  if (quickMeasurementTimer) clearTimeout(quickMeasurementTimer)
  if (quickMeasurementTick) clearInterval(quickMeasurementTick)
  quickMeasurementTimer = null
  quickMeasurementTick = null

  const button = document.querySelector('#quickMeasureButton')
  if (button) {
    button.classList.remove('measuring')
    button.textContent = '✨ かんたん音域測定（12秒）'
  }
}

async function startQuickMeasurement() {
  if (quickMeasurementActive) {
    stopRangeMeasurement()
    return
  }

  if (measuringMode) {
    stopRangeMeasurement()
  }

  quickMeasurementActive = true
  const button = document.querySelector('#quickMeasureButton')
  button.classList.add('measuring')

  await startRangeMeasurement('limit')

  if (measuringMode !== 'limit') {
    resetQuickMeasurementUi()
    return
  }

  const startedAt = Date.now()
  const updateCountdown = () => {
    const elapsed = Math.floor((Date.now() - startedAt) / 1000)
    const remaining = Math.max(0, QUICK_MEASURE_SECONDS - elapsed)
    button.textContent = `⏹ 測定中… あと${remaining}秒（タップで終了）`
  }

  updateCountdown()
  quickMeasurementTick = setInterval(updateCountdown, 250)
  quickMeasurementTimer = setTimeout(() => {
    if (quickMeasurementActive && measuringMode === 'limit') {
      stopRangeMeasurement()
    }
  }, QUICK_MEASURE_SECONDS * 1000)
}

// ==========================================
// 音域保存
// ==========================================

function saveRangeData() {
  activeRangePreset = null
  const restoreButton = document.querySelector('#clearSampleRange')
  if (restoreButton) restoreButton.hidden = true
  document.querySelectorAll('[data-range-preset]').forEach(b => b.setAttribute('aria-pressed','false'))
  saveRangeDataToStorage({ hasAnyRange, limitLowestMidi, limitHighestMidi, comfortLowestMidi, comfortHighestMidi })
}

function loadRangeData() {
  const data = loadRangeDataFromStorage()
  if (!data) return false
  limitLowestMidi = data.limitLowestMidi
  limitHighestMidi = data.limitHighestMidi
  comfortLowestMidi = data.comfortLowestMidi
  comfortHighestMidi = data.comfortHighestMidi
  return hasAnyRange()
}

function updateSavedRangeDisplay() {
  updateSavedRangeDisplayFromStorage({ hasLimitRange, hasComfortRange, hasAnyRange, limitLowestMidi, limitHighestMidi, comfortLowestMidi, comfortHighestMidi, midiToNoteName, updateRangeKeys, renderRecommendations })
}
// 音域があるか
// ==========================================

function hasLimitRange() {
  return (
    limitLowestMidi !== null &&
    limitHighestMidi !== null
  )
}

function hasComfortRange() {
  return (
    comfortLowestMidi !== null &&
    comfortHighestMidi !== null
  )
}

function hasAnyRange() {
  return (
    hasLimitRange() ||
    hasComfortRange()
  )
}


// ==========================================
// おすすめキー計算
// ==========================================

function starText(number) {
  return (
    '★'.repeat(number) +
    '☆'.repeat(
      5 - number
    )
  )
}


// ==========================================
// おすすめ曲
// ★ 上位5曲だけ表示
// ==========================================

function renderRecommendations() {
  renderOriginalKeyPanel({songs:SONGS,range:getRangeForSummary(),openSong:showSongAnalysis,preview:Boolean(activeRangePreset),trackEvent:trackUsageEvent})
  updatePracticePicks({songs:SONGS,range:getRangeForSummary(),openSong:showSongAnalysis,preview:Boolean(activeRangePreset)})

  const container =
    document.querySelector(
      '#recommendations'
    )

  const required =
    document.querySelector(
      '#rangeRequired'
    )

  container.innerHTML = ''


  if (!hasAnyRange()) {

    required.classList.remove(
      'hidden'
    )

    return
  }


  required.classList.add(
    'hidden'
  )


  const analysed =
    SONGS
      .map(
        song => {

          const result =
            calculateSongKey(song, { limitLowestMidi, limitHighestMidi, comfortLowestMidi, comfortHighestMidi })

          return {
            song,
            result
          }
        }
      )
      .filter(
        item =>
          item.result !== null
      )
      .map(
        item => ({
          ...item,
          stars:
            getSongStars(
              item.result
            )
        })
      )


  analysed.sort(
    (a, b) => {

      if (
        b.stars !==
        a.stars
      ) {
        return (
          b.stars -
          a.stars
        )
      }

      const verifiedDifference =
        Number(b.song.rangeVerified === true) -
        Number(a.song.rangeVerified === true)
      if (verifiedDifference) return verifiedDifference
      return (
        a.result.score -
        b.result.score
      )
    }
  )


  const recommendations =
    analysed.slice(0, recommendationDisplayCount)


  recommendations.forEach(
    ({
      song,
      result,
      stars
    }) => {

      const card =
        document.createElement(
          'a'
        )

      card.className =
        'song-card'
      card.setAttribute('aria-label',song.title+' / '+song.artist+' を診断する')

      card.href =
        getSongPageHref(song)


      const badgeText = result.fitsComfort
        ? result.shift === 0 ? '原キーで歌いやすい'
          : result.shift < 0 ? 'キーを下げると歌いやすい' : 'キーを上げると歌いやすい'
        : result.fitsLimit ? '限界音域内で歌える候補' : '一部音域外のため要注意'
      const rangeReason = result.fitsComfort
        ? '測定した快適音域を基準にした判定'
        : result.fitsLimit ? '測定した限界音域の範囲内'
          : `音域外：高音${result.highOverflow}半音・低音${result.lowOverflow}半音`

      card.innerHTML = `
        <div class="song-card-main">

          <strong>
            ${song.title}
          </strong>

          <span>
            ${song.artist}
          </span>

          <small>
            ${badgeText}
          </small>
          <small class="recommendation-reason">${rangeReason}</small>
          <span class="recommendation-cta">タップして曲診断 →</span>

        </div>


        <div class="song-card-right">

          <div class="stars">
            ${starText(stars)}
          </div>

          <strong class="mini-key">
            ${formatKeyShift(
              result.shift
            )}
          </strong>

        </div>
      `


      card.addEventListener(
        'click',
        event => {
          event.preventDefault()
          trackUsageEvent('song_selected',{source:'recommendations',
            range_available: song.rangeVerified===true?'yes':'reference'})
          showSongAnalysis(song)
        }
      )


      container.appendChild(
        card
      )

    }
  )

  const moreButton = document.querySelector('#moreRecommendationsButton')
  if (moreButton) {
    const hasMore = analysed.length > recommendationDisplayCount
    moreButton.classList.toggle('hidden', !hasMore)
    moreButton.textContent =
      recommendationDisplayCount <= 5
        ? 'おすすめをもっと見る'
        : '表示を5曲に戻す'
  }
}


// ==========================================
// 曲検索
// ★ 入力するまで一覧を表示しない
// ==========================================
// ==========================================
// 人気10曲
// ==========================================

// ==========================================
// 人気曲候補
// 毎日この中から10曲を自動表示
// ==========================================

const POPULAR_SONGS_POOL = [

  {
    title: 'ライラック',
    artist: 'Mrs. GREEN APPLE'
  },

  {
    title: '怪獣の花唄',
    artist: 'Vaundy'
  },

  {
    title: 'Bling-Bang-Bang-Born',
    artist: 'Creepy Nuts'
  },

  {
    title: '幾億光年',
    artist: 'Omoinotake'
  },

  {
    title: '晩餐歌',
    artist: 'tuki.'
  },

  {
    title: 'Subtitle',
    artist: 'Official髭男dism'
  },

  {
    title: 'アイドル',
    artist: 'YOASOBI'
  },

  {
    title: 'ドライフラワー',
    artist: '優里'
  },

  {
    title: '残響散歌',
    artist: 'Aimer'
  },

  {
    title: 'マリーゴールド',
    artist: 'あいみょん'
  },

  {
    title: 'ケセラセラ',
    artist: 'Mrs. GREEN APPLE'
  },

  {
    title: '青と夏',
    artist: 'Mrs. GREEN APPLE'
  },

  {
    title: 'ダーリン',
    artist: 'Mrs. GREEN APPLE'
  },

  {
    title: '僕のこと',
    artist: 'Mrs. GREEN APPLE'
  },

  {
    title: 'ダンスホール',
    artist: 'Mrs. GREEN APPLE'
  },

  {
    title: '新時代',
    artist: 'Ado'
  },

  {
    title: '唱',
    artist: 'Ado'
  },

  {
    title: '私は最強',
    artist: 'Ado'
  },

  {
    title: '踊',
    artist: 'Ado'
  },

  {
    title: '夜に駆ける',
    artist: 'YOASOBI'
  },

  {
    title: '怪物',
    artist: 'YOASOBI'
  },

  {
    title: '群青',
    artist: 'YOASOBI'
  },

  {
    title: 'ベテルギウス',
    artist: '優里'
  },

  {
    title: '水平線',
    artist: 'back number'
  },

  {
    title: '高嶺の花子さん',
    artist: 'back number'
  },

  {
    title: 'Lemon',
    artist: '米津玄師'
  },

  {
    title: 'きらり',
    artist: '藤井風'
  },

  {
    title: '花',
    artist: '藤井風'
  },

  {
    title: 'SPECIALZ',
    artist: 'King Gnu'
  },

  {
    title: '花になって',
    artist: '緑黄色社会'
  }

]


// ==========================================
// 日付から固定乱数を作る
// 同じ日は同じ10曲
// 翌日になると自動で変わる
// ==========================================

function getDailySeed() {

  const now =
    new Date()


  const dateText =
    `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`


  let seed = 0


  for (
    let i = 0;
    i < dateText.length;
    i++
  ) {

    seed =
      (
        seed * 31 +
        dateText.charCodeAt(i)
      ) >>> 0

  }


  return seed
}


function seededRandom(seed) {

  let value =
    seed >>> 0


  return function () {

    value +=
      0x6D2B79F5


    let t =
      value


    t =
      Math.imul(
        t ^ (t >>> 15),
        t | 1
      )


    t ^=
      t +
      Math.imul(
        t ^ (t >>> 7),
        t | 61
      )


    return (
      (
        t ^ (t >>> 14)
      ) >>> 0
    ) / 4294967296

  }
}


// ==========================================
// 今日の人気10曲
// ==========================================

function getDailyPopularSongs() {

  const availableSongs =
    POPULAR_SONGS_POOL
      .map(
        popular => {

          return SONGS.find(
            song =>
              song.title ===
                popular.title &&
              song.artist ===
                popular.artist
          )

        }
      )
      .filter(Boolean)


  const random =
    seededRandom(
      getDailySeed()
    )


  const shuffled =
    [...availableSongs]


  for (
    let i =
      shuffled.length - 1;
    i > 0;
    i--
  ) {

    const j =
      Math.floor(
        random() *
        (i + 1)
      )


    const temp =
      shuffled[i]

    shuffled[i] =
      shuffled[j]

    shuffled[j] =
      temp
  }


  return shuffled.slice(
    0,
    10
  )
}


// ==========================================
// 人気10曲表示
// ==========================================

// ==========================================
// 最新人気10曲
// ==========================================

async function renderPopularSongs() {

  const container =
    document.querySelector(
      '#popularSongs'
    )


  if (!container) {
    return
  }


  container.innerHTML = `
    <div class="popular-loading">
      人気ランキングを読み込んでいます...
    </div>
  `


  try {

    const response =
      await fetch(
        `/popular-songs.json?t=${Date.now()}`
      )


    if (!response.ok) {

      throw new Error(
        'ランキング取得失敗'
      )

    }


    const data =
      await response.json()


    container.innerHTML = ''


    let displayed =
      0


    for (
      const popular of
      data.songs
    ) {

      const song =
        SONGS.find(
          item =>
            item.title ===
              popular.title &&
            item.artist ===
              popular.artist
        )


      if (!song) {
        continue
      }


      displayed++


      const item =
        document.createElement(
          'a'
        )


      item.className =
        'search-song-item'

      // Ranking entries without a generated song page still open the song search.
      item.href = '/?search=' + encodeURIComponent(song.title)


      let rankDetail = ''


      if (
        popular.damRank ||
        popular.joysoundRank
      ) {

        const details = []


        if (
          popular.damRank
        ) {

          details.push(
            `DAM ${popular.damRank}位`
          )

        }


        if (
          popular.joysoundRank
        ) {

          details.push(
            `JOYSOUND ${popular.joysoundRank}位`
          )

        }


        rankDetail =
          details.join(' / ')

      }


      item.innerHTML = `

        <div
          style="
            display:flex;
            align-items:center;
            gap:12px;
          "
        >

          <div
            class="popular-rank"
          >
            ${displayed}
          </div>


          <div>

            <strong>
              ${song.title}
            </strong>


            <span>
              ${song.artist}
            </span>


            ${
              rankDetail
                ? `
                  <small
                    class="popular-source"
                  >
                    ${rankDetail}
                  </small>
                `
                : ''
            }

          </div>

        </div>


        <span
          class="search-arrow"
        >
          ›
        </span>
      `


      item.addEventListener(
        'click',
        event => {

          event.preventDefault()

          showSongAnalysis(
            song
          )

        }
      )


      container.appendChild(
        item
      )

    }


    const description =
      document.querySelector(
        '.popular-songs-description'
      )


    if (
      description &&
      data.updatedAt
    ) {

      const date =
        new Date(
          data.updatedAt
        )


      const ageDays = (Date.now() - date.getTime()) / (24 * 60 * 60 * 1000)
      const referenceOnly = data.isFallback === true ||
        !Number.isFinite(ageDays) || ageDays > 14
      description.textContent = referenceOnly
        ? `人気曲の参考リスト（最新ランキングの取得を確認できていません・${Number.isFinite(ageDays) ? date.toLocaleDateString('ja-JP') : '更新日不明'}）`
        : `DAM・JOYSOUNDの人気曲（${date.toLocaleDateString('ja-JP')}更新）`

    }

  } catch (error) {

    console.error(
      error
    )


    container.innerHTML = `
      <div class="no-song">
        人気曲ランキングを読み込めませんでした
      </div>
    `

  }
}



// ==========================================
// キー変更表
// ==========================================

function renderKeyShiftTable(
  song,
  recommendedShift = null
) {

  const container =
    document.querySelector(
      '#keyShiftTable'
    )


  if (!container) {
    return
  }


  const songLow =
    getSongLowMidi(song)

  const songHigh =
    getSongHighMidi(song)

  

  if (
    !Number.isFinite(songLow) ||
    !Number.isFinite(songHigh)
  ) {

    container.innerHTML =
      '音域データがありません'

    return
  }


  container.innerHTML = ''


  for (
    let shift = -6;
    shift <= 6;
    shift++
  ) {

    const shiftedLow =
      songLow + shift

    const shiftedHigh =
      songHigh + shift


    const row =
      document.createElement(
        'div'
      )


    row.className =
      'key-shift-row'


    if (
      recommendedShift !== null &&
      shift === recommendedShift
    ) {

      row.classList.add(
        'recommended'
      )

    }


    const recommendedBadge =
      recommendedShift !== null &&
      shift === recommendedShift
        ? '<span class="recommended-badge">おすすめ</span>'
        : ''


    row.innerHTML = `

      <div class="key-shift-name">

        <strong>
          ${formatKeyShift(
            shift
          )}
        </strong>

        ${recommendedBadge}

      </div>


      <div class="key-shift-range">

        ${midiToNoteName(
          shiftedLow
        )}

        <span>〜</span>

        ${midiToNoteName(
          shiftedHigh
        )}

      </div>

    `


    container.appendChild(
      row
    )

  }
}
// ==========================================
// 曲分析
// ==========================================


function renderSongRangeComparison(songLow, songHigh, keyShift) {
  const range = getRangeForSummary()
  const panel = document.querySelector('#rangeComparison')
  if (!panel) return
  const chart = range ? createRangeComparison(range.low, range.high, songLow, songHigh, keyShift) : null
  panel.classList.toggle('hidden', !chart)
  if (!chart) return
  for (const [id, bar] of [['#userRangeBar', chart.user], ['#songRangeBar', chart.song]]) {
    const el = document.querySelector(id)
    el.style.left = bar.left.toFixed(2) + '%'
    el.style.width = Math.max(bar.width, 1).toFixed(2) + '%'
  }
  document.querySelector('#userRangeLabel').textContent =
    midiToNoteName(range.low) + ' 〜 ' + midiToNoteName(range.high)
  document.querySelector('#songRangeLabel').textContent =
    midiToNoteName(chart.shiftedLow) + ' 〜 ' + midiToNoteName(chart.shiftedHigh)
  document.querySelector('#rangeAxisLow').textContent = midiToNoteName(chart.axisLow)
  document.querySelector('#rangeAxisHigh').textContent = midiToNoteName(chart.axisHigh)
  document.querySelector('#rangeCompareNote').textContent = activeRangePreset
    ? '体験用の参考声域との比較です。実際の歌いやすさの判定にはマイク測定をお試しください。'
    : '音域は同じ目盛りで表示しています。最高音が収まっても、声の出しやすさには個人差があります。'
}

function showSongAnalysis(song) {
  const registers=registerDetails(song)
  const detail=document.querySelector('#registerRangeDetails')
  if(detail)detail.textContent=(song.rangeVersion?'対象音源：'+song.rangeVersion+' ／ ':'')+'地声最低音：'+(registers?.chestLowLabel??'未確認')+' ／ 地声最高音：'+(registers?.chestHighLabel??'未確認')+' ／ 裏声最高音：'+(registers?.falsettoHighLabel??'未確認')+' ／ フェイク最高音：'+(song.adLibHighLabel??'未確認')+(song.adLibHighLabel?'（通常の音域とは別に表示）':song.adLibExampleLabel?' ／ フェイクの使用例：'+song.adLibExampleLabel+'（最高音は未確認）':'')
  const keyDetail=document.querySelector('#registerKeyDetails')
  if(keyDetail){
    keyDetail.textContent=''
    if(registers?.chestLow!=null&&registers?.chestHigh!=null&&hasAnyRange()){
      const result=calculateSongKey({minMidi:registers.chestLow,maxMidi:registers.chestHigh},{limitLowestMidi,limitHighestMidi,comfortLowestMidi,comfortHighestMidi})
      if(result)keyDetail.textContent='地声音域だけを比較したキーの目安：'+formatKeyShift(result.shift)+'（裏声部分を地声で歌える保証ではありません）'
    }
  }


  const sourceElement = document.querySelector('#analysisRangeSource')
  if (sourceElement) {
    sourceElement.replaceChildren()
    const hasNumbers = Number.isFinite(getSongLowMidi(song)) &&
      Number.isFinite(getSongHighMidi(song))
    const verified = hasNumbers && song.rangeVerified === true &&
      /^https:\/\//.test(song.rangeSource ?? '')
    const label = !hasNumbers ? '音域未登録' : verified ? '出典確認済みの音域' : '音域の参考値（未検証）'
    sourceElement.append(document.createTextNode(label))
    if (verified) {
      const link = document.createElement('a')
      link.href = song.rangeSource
      link.target = '_blank'
      link.rel = 'noopener noreferrer'
      link.textContent = '参照元を確認'
      sourceElement.append(' ・ ', link)
    } else if (hasNumbers) {
      const warning = document.createElement('strong')
      warning.textContent = ' ・ ※出典未確認のためキー判定は参考情報です。'
      sourceElement.append(warning)
    }
  }

  selectedSong = song
  addRecentSong(song)
  updateSelectedSongActions()
  showKaraokeNoteForm(song)
  smartTools?.selectSong(song)
  karaokeExtras.updateSelected(song)


  const card =
    document.querySelector(
      '#songAnalysisCard'
    )

  card.classList.remove(
    'hidden'
  )
  document.querySelector('#keyHero')?.classList.add('hidden')
  document.querySelector('#rangeComparison')?.classList.add('hidden')

  const songLow =
    getSongLowMidi(song)

  const songHigh =
    getSongHighMidi(song)

  if (
  !Number.isFinite(songLow) ||
  !Number.isFinite(songHigh)
) {
  selectedSongAnalysis = null

  document.querySelector(
    '#analysisTitle'
  ).textContent =
    song.title

  document.querySelector(
    '#analysisArtist'
  ).textContent =
    song.artist

  document.querySelector(
    '#originalRange'
  ).textContent =
    '音域データ準備中'

  document.querySelector(
    '#recommendedKey'
  ).textContent =
    '---'

  document.querySelector(
    '#shiftedRange'
  ).textContent =
    '---'

  document.querySelector(
    '#keyShiftTable'
  ).innerHTML = ''

  const judgement =
    document.querySelector(
      '#keyJudgement'
    )

  judgement.className =
    'key-judgement warning'

  judgement.textContent =
    'この曲の音域データは現在準備中です'

  card.scrollIntoView({
    behavior: 'smooth',
    block: 'center'
  })

  return
}

  document.querySelector(
    '#analysisTitle'
  ).textContent =
    song.title


  document.querySelector(
    '#analysisArtist'
  ).textContent =
    song.artist


  document.querySelector(
    '#originalRange'
  ).textContent =
    `${midiToNoteName(
      songLow
    )} 〜 ${midiToNoteName(
      songHigh
    )}`


  const keyElement =
    document.querySelector(
      '#recommendedKey'
    )

  const shiftedElement =
    document.querySelector(
      '#shiftedRange'
    )

  const judgement =
    document.querySelector(
      '#keyJudgement'
    )


  if (!hasAnyRange()) {

    selectedSongAnalysis =
      null

    document.querySelector(
      '#keyShiftTable'
    ).innerHTML = ''

    keyElement.textContent =
      '---'

    shiftedElement.textContent =
      '---'

    judgement.className =
      'key-judgement warning'

    judgement.textContent =
      '先にあなたの音域を測定してください'


    card.scrollIntoView({
      behavior: 'smooth',
      block: 'center'
    })

    return
  }


  const result =
    calculateSongKey(song, { limitLowestMidi, limitHighestMidi, comfortLowestMidi, comfortHighestMidi })

  selectedSongAnalysis =
    result

    renderKeyShiftTable(
      song,
      result.shift
    )

  keyElement.textContent =
    formatKeyShift(
      result.shift
    )


  shiftedElement.textContent =
    `${midiToNoteName(
      result.shiftedLow
    )} 〜 ${midiToNoteName(
      result.shiftedHigh
    )}`
  document.querySelector('#heroSuggestedKey').textContent = formatKeyShift(result.shift)
  document.querySelector('#keyHeroHelp').textContent = activeRangePreset
    ? '参考声域で試したキーです（実測結果ではありません）'
    : '測定した音域から計算したキーの目安です'
  document.querySelector('#keyHero').classList.remove('hidden')
  renderSongRangeComparison(songLow, songHigh, result.shift)


  if (
    result.fitsComfort
  ) {

    judgement.className =
      'key-judgement good'


    if (
      result.shift === 0
    ) {

      judgement.textContent =
        '✓ 原キーで快適音域に収まります。かなり歌いやすい候補です。'

    } else {

      judgement.textContent =
        `✓ キー${formatKeyShift(
          result.shift
        )}なら快適音域に収まります。`

    }

  } else if (
    result.fitsLimit
  ) {

    judgement.className =
      'key-judgement caution'

    judgement.textContent =
      `△ キー${formatKeyShift(
        result.shift
      )}なら限界音域には収まりますが、一部きつく感じる可能性があります。`

  } else {

    judgement.className =
      'key-judgement warning'


    if (
      result.highOverflow >
      result.lowOverflow
    ) {

      judgement.textContent =
        `高音側が約${result.highOverflow}半音ほど厳しいです。キー${formatKeyShift(
          result.shift
        )}が最も近い候補です。`

    } else if (
      result.lowOverflow > 0
    ) {

      judgement.textContent =
        `低音側が約${result.lowOverflow}半音ほど厳しいです。キー${formatKeyShift(
          result.shift
        )}が最も近い候補です。`

    } else {

      judgement.textContent =
        `キー${formatKeyShift(
          result.shift
        )}が最も歌いやすい候補です。`

    }

  }


  card.scrollIntoView({
    behavior: 'smooth',
    block: 'center'
  })
}


// ==========================================
// グラフ
// ==========================================

const pitchCanvas =
  document.querySelector(
    '#pitchCanvas'
  )

const canvasContext =
  pitchCanvas.getContext(
    '2d'
  )

const pitchHistory = []

let graphCenterMidi = 60


function resizeCanvas() {

  const rect =
    pitchCanvas
      .getBoundingClientRect()

  const dpr =
    window.devicePixelRatio ||
    1


  pitchCanvas.width =
    Math.round(
      rect.width * dpr
    )

  pitchCanvas.height =
    Math.round(
      rect.height * dpr
    )


  canvasContext.setTransform(
    dpr,
    0,
    0,
    dpr,
    0,
    0
  )


  drawPitchGraph()
}


window.addEventListener(
  'resize',
  resizeCanvas
)


function trimPitchHistory() {

  const oldest =
    performance.now() -
    GRAPH_SECONDS * 1000


  while (
    pitchHistory.length > 0 &&
    pitchHistory[0].time < oldest
  ) {

    pitchHistory.shift()

  }
}


function addPitchPoint(frequency) {

  const now =
    performance.now()

  const midi =
    frequencyToMidi(
      frequency
    )


  pitchHistory.push({
    time: now,
    midi
  })


  trimPitchHistory()


  if (
    practiceMode &&
    targetMidi !== null
  ) {

    graphCenterMidi =
      targetMidi

  } else {

    graphCenterMidi =
      graphCenterMidi *
      0.85 +
      midi *
      0.15
  }


  document.querySelector(
    '#graphCurrentNote'
  ).textContent =
    midiToNoteName(
      Math.round(midi)
    )
}


function addGraphGap() {

  trimPitchHistory()

  const now =
    performance.now()

  const last =
    pitchHistory[
      pitchHistory.length - 1
    ]


  if (
    !last ||
    last.midi !== null
  ) {

    pitchHistory.push({
      time: now,
      midi: null
    })
  }
}


function drawPitchGraph() {

  trimPitchHistory()


  const rect =
    pitchCanvas
      .getBoundingClientRect()

  const width =
    rect.width

  const height =
    rect.height


  if (
    width <= 0 ||
    height <= 0
  ) {
    return
  }


  canvasContext.clearRect(
    0,
    0,
    width,
    height
  )


  const labelWidth = 48
  const rightPadding = 10
  const topPadding = 12
  const bottomPadding = 12

  const graphLeft =
    labelWidth

  const graphRight =
    width - rightPadding

  const graphTop =
    topPadding

  const graphBottom =
    height - bottomPadding

  const graphHeight =
    graphBottom - graphTop

  const graphWidth =
    graphRight - graphLeft


  canvasContext.fillStyle =
    '#fafbfc'

  canvasContext.fillRect(
    graphLeft,
    graphTop,
    graphWidth,
    graphHeight
  )


  const minMidi =
    Math.floor(
      graphCenterMidi -
      GRAPH_RANGE
    )

  const maxMidi =
    Math.ceil(
      graphCenterMidi +
      GRAPH_RANGE
    )


  for (
    let midi = minMidi;
    midi <= maxMidi;
    midi++
  ) {

    const ratio =
      (maxMidi - midi) /
      (maxMidi - minMidi)

    const y =
      graphTop +
      ratio *
      graphHeight

    const isC =
      midi % 12 === 0


    canvasContext.beginPath()

    canvasContext.strokeStyle =
      isC
        ? '#c7cbd1'
        : '#e7e9ed'

    canvasContext.lineWidth =
      isC
        ? 1.5
        : 1

    canvasContext.moveTo(
      graphLeft,
      y
    )

    canvasContext.lineTo(
      graphRight,
      y
    )

    canvasContext.stroke()


    canvasContext.fillStyle =
      isC
        ? '#36383d'
        : '#858991'

    canvasContext.font =
      isC
        ? 'bold 11px Arial'
        : '10px Arial'

    canvasContext.textAlign =
      'right'

    canvasContext.textBaseline =
      'middle'

    canvasContext.fillText(
      midiToNoteName(midi),
      graphLeft - 7,
      y
    )
  }


  if (
    practiceMode &&
    targetMidi !== null &&
    targetMidi >= minMidi &&
    targetMidi <= maxMidi
  ) {

    const ratio =
      (
        maxMidi -
        targetMidi
      ) /
      (
        maxMidi -
        minMidi
      )

    const y =
      graphTop +
      ratio *
      graphHeight


    canvasContext.save()

    canvasContext.beginPath()

    canvasContext.setLineDash([
      8,
      6
    ])

    canvasContext.strokeStyle =
      '#7c4dff'

    canvasContext.lineWidth =
      3

    canvasContext.moveTo(
      graphLeft,
      y
    )

    canvasContext.lineTo(
      graphRight,
      y
    )

    canvasContext.stroke()

    canvasContext.setLineDash(
      []
    )

    canvasContext.fillStyle =
      '#7c4dff'

    canvasContext.font =
      'bold 11px Arial'

    canvasContext.textAlign =
      'left'

    canvasContext.textBaseline =
      'bottom'

    canvasContext.fillText(
      `TARGET ${midiToNoteName(
        targetMidi
      )}`,
      graphLeft + 6,
      y - 5
    )

    canvasContext.restore()
  }


  const now =
    performance.now()

  const startTime =
    now -
    GRAPH_SECONDS * 1000

  let segment = []


  function drawSegment() {

    if (
      segment.length < 2
    ) {

      segment = []

      return
    }


    canvasContext.beginPath()

    canvasContext.strokeStyle =
      '#27ae60'

    canvasContext.lineWidth =
      3

    canvasContext.lineJoin =
      'round'

    canvasContext.lineCap =
      'round'


    segment.forEach(
      (point, index) => {

        if (
          index === 0
        ) {

          canvasContext.moveTo(
            point.x,
            point.y
          )

        } else {

          canvasContext.lineTo(
            point.x,
            point.y
          )
        }
      }
    )


    canvasContext.stroke()

    segment = []
  }


  let previousTime = null


  for (
    const point of
    pitchHistory
  ) {

    if (
      point.midi === null
    ) {

      drawSegment()

      previousTime = null

      continue
    }


    if (
      point.midi <
        minMidi - 1 ||
      point.midi >
        maxMidi + 1
    ) {

      drawSegment()

      previousTime = null

      continue
    }


    if (
      previousTime !== null &&
      point.time -
        previousTime >
        250
    ) {

      drawSegment()
    }


    const xRatio =
      (
        point.time -
        startTime
      ) /
      (
        GRAPH_SECONDS *
        1000
      )

    const x =
      graphLeft +
      xRatio *
      graphWidth


    const yRatio =
      (
        maxMidi -
        point.midi
      ) /
      (
        maxMidi -
        minMidi
      )

    const y =
      graphTop +
      yRatio *
      graphHeight


    segment.push({
      x,
      y
    })

    previousTime =
      point.time
  }


  drawSegment()
}


function graphLoop() {

  drawPitchGraph()

  requestAnimationFrame(
    graphLoop
  )
}


// ==========================================
// ピッチ練習
// ==========================================

function updateTargetKey() {

  document.querySelectorAll(
    '.piano-key'
  ).forEach(
    key => {

      key.classList.remove(
        'target-note'
      )
    }
  )


  if (
    !practiceMode ||
    targetMidi === null
  ) {
    return
  }


  const key =
    document.querySelector(
      `[data-midi="${targetMidi}"]`
    )


  if (key) {

    key.classList.add(
      'target-note'
    )
  }
}


function setTargetNote(midi) {

  targetMidi = midi

  graphCenterMidi = midi


  document.querySelector(
    '#targetNote'
  ).textContent =
    midiToNoteName(midi)


  const feedback =
    document.querySelector(
      '#practiceFeedback'
    )

  feedback.textContent =
    `${midiToNoteName(
      midi
    )} を声で出してみましょう`

  feedback.className =
    'practice-feedback'


  updateTargetKey()
}


function updatePractice(frequency) {

  if (
    !practiceMode ||
    targetMidi === null
  ) {
    return
  }


  const exactMidi =
    frequencyToMidi(
      frequency
    )

  const currentMidi =
    Math.round(
      exactMidi
    )

  const differenceCents =
    (
      exactMidi -
      targetMidi
    ) * 100


  document.querySelector(
    '#practiceCurrentNote'
  ).textContent =
    midiToNoteName(
      currentMidi
    )


  const rounded =
    Math.round(
      differenceCents
    )


  document.querySelector(
    '#practiceCents'
  ).textContent =
    rounded > 0
      ? `+${rounded}`
      : `${rounded}`


  const feedback =
    document.querySelector(
      '#practiceFeedback'
    )

  const abs =
    Math.abs(
      differenceCents
    )


  if (abs <= 5) {

    feedback.textContent =
      'PERFECT! 🎉'

    feedback.className =
      'practice-feedback perfect'

  } else if (
    abs <= 10
  ) {

    feedback.textContent =
      'GOOD! ✓'

    feedback.className =
      'practice-feedback good'

  } else if (
    differenceCents < 0
  ) {

    feedback.textContent =
      'もう少し高く ↑'

    feedback.className =
      'practice-feedback adjust'

  } else {

    feedback.textContent =
      'もう少し低く ↓'

    feedback.className =
      'practice-feedback adjust'
  }
}


document.querySelector(
  '#practiceButton'
).addEventListener(
  'click',
  () => {

    practiceMode =
      !practiceMode

    const button =
      document.querySelector(
        '#practiceButton'
      )

    if (practiceMode) {

      // GA4：ピッチ練習を開始した回数を計測
      if (
        typeof window.gtag ===
        'function'
      ) {

        window.gtag(
          'event',
          'pitch_practice_start',
          {
            practice_source:
              window.location.hash ===
              '#pitch-practice'
                ? 'pitch_practice_link'
                : 'top_page'
          }
        )
      }

      button.textContent =
        '練習モード ON'

      button.classList.add(
        'active'
      )

      document.querySelector(
        '#practiceFeedback'
      ).textContent =
        '鍵盤から練習したい音を選んでください'

    } else {

      button.textContent =
        '練習モード OFF'

      button.classList.remove(
        'active'
      )

      targetMidi = null

      document.querySelector(
        '#targetNote'
      ).textContent =
        '---'

      document.querySelector(
        '#practiceCurrentNote'
      ).textContent =
        '---'

      document.querySelector(
        '#practiceCents'
      ).textContent =
        '---'

      document.querySelector(
        '#practiceFeedback'
      ).textContent =
        '練習モードをONにしてください'

      document.querySelector(
        '#practiceFeedback'
      ).className =
        'practice-feedback'

      updateTargetKey()
    }
  }
)

    

// ==========================================
// 曲の最高音を練習
// ==========================================

document.querySelector(
  '#practiceSongKey'
).addEventListener(
  'click',
  async () => {

    if (
      !selectedSong ||
      !selectedSongAnalysis
    ) {

      document.querySelector(
        '#status'
      ).textContent =
        '先に音域を測定して曲を選択してください'

      return
    }


    practiceMode = true


    const button =
      document.querySelector(
        '#practiceButton'
      )

    button.textContent =
      '練習モード ON'

    button.classList.add(
      'active'
    )


    const practiceMidi =
      getSongHighMidi(
        selectedSong
      ) +
      selectedSongAnalysis.shift


    setTargetNote(
      practiceMidi
    )


    await playTone(
      midiToFrequency(
        practiceMidi
      )
    )


    document.querySelector(
      '#practiceFeedback'
    ).textContent =
      `${selectedSong.title}の最高音 ${midiToNoteName(
        practiceMidi
      )} を練習してみましょう`


    document.querySelector(
      '.practice-card'
    ).scrollIntoView({
      behavior: 'smooth',
      block: 'center'
    })
  }
)


// ==========================================
// マイク感度
// ==========================================

function updateSensitivity(value) {

  const sensitivity =
    Number(value)


  document.querySelector(
    '#sensitivityValue'
  ).textContent =
    sensitivity


  const thresholds = {
    1: 0.040,
    2: 0.032,
    3: 0.026,
    4: 0.020,
    5: 0.016,
    6: 0.012,
    7: 0.009,
    8: 0.007,
    9: 0.0055,
    10: 0.0045
  }


  micThreshold =
    thresholds[
      sensitivity
    ]
}


document.querySelector(
  '#sensitivitySlider'
).addEventListener(
  'input',
  event => {

    updateSensitivity(
      event.target.value
    )
  }
)


updateSensitivity(5)


// 曲ページからの指定曲は、カタログ読み込み完了後に開きます。

// オクターブボタン
// ==========================================

document.querySelectorAll(
  '.octave-button'
).forEach(
  button => {

    button.addEventListener(
      'click',
      () => {

        const octave =
          Number(
            button.dataset.octave
          )

        const midi =
          12 *
          (octave + 1)

        const key =
          document.querySelector(
            `[data-midi="${midi}"]`
          )


        if (key) {

          key.scrollIntoView({
            behavior: 'smooth',
            inline: 'center',
            block: 'nearest'
          })
        }
      }
    )
  }
)


// ==========================================
// RMS
// ==========================================

function updateVolumeMeter(rms) {
  let percent = rms * 800
  percent = Math.max(0, Math.min(100, percent))

  document.querySelector('#volumeBar').style.width = `${percent}%`
  document.querySelector('#volumePercent').textContent = `${Math.round(percent)}%`
}

// ==========================================
// YIN
// ==========================================

// ==========================================
// 音程平滑化
// ==========================================

// ==========================================
// 現在音の鍵盤
// ==========================================

// ==========================================
// 音域鍵盤色
// ==========================================

function updateRangeKeys() {

  document.querySelectorAll(
    '.piano-key'
  ).forEach(
    key => {

      key.classList.remove(
        'in-limit-range',
        'in-comfort-range',
        'limit-edge'
      )


      const midi =
        Number(
          key.dataset.midi
        )


      if (
        hasLimitRange() &&
        midi >=
          limitLowestMidi &&
        midi <=
          limitHighestMidi
      ) {

        key.classList.add(
          'in-limit-range'
        )
      }


      if (
        hasComfortRange() &&
        midi >=
          comfortLowestMidi &&
        midi <=
          comfortHighestMidi
      ) {

        key.classList.add(
          'in-comfort-range'
        )
      }


      if (
        hasLimitRange() &&
        (
          midi ===
            limitLowestMidi ||
          midi ===
            limitHighestMidi
        )
      ) {

        key.classList.add(
          'limit-edge'
        )
      }
    }
  )
}


// ==========================================
// 安定ゲージ
// ==========================================

function updateStableProgress(
  progress,
  text
) {

  const safeProgress =
    Math.max(
      0,
      Math.min(
        100,
        progress
      )
    )


  document.querySelector(
    '#stableProgress'
  ).style.width =
    `${safeProgress}%`


  document.querySelector(
    '#stableText'
  ).textContent =
    text
}


// ==========================================
// 音域記録
// ==========================================

function recordRange(
  midi,
  cents
) {

  if (!measuringMode) {

    candidateMidi = null
    candidateStartTime = null

    return
  }


  if (
    midi <
      START_MIDI ||
    midi >
      END_MIDI
  ) {
    return
  }


  if (
    Math.abs(cents) >
    MAX_CENT_DEVIATION
  ) {

    candidateMidi = null
    candidateStartTime = null


    updateStableProgress(
      0,
      `${midiToNoteName(
        midi
      )}：音程を安定させてください`
    )

    return
  }


  const now =
    performance.now()


  if (
    candidateMidi !==
    midi
  ) {

    candidateMidi =
      midi

    candidateStartTime =
      now


    updateStableProgress(
      0,
      `${midiToNoteName(
        midi
      )} を判定中`
    )

    return
  }


  const stableTime =
    now -
    candidateStartTime


  const progress =
    (
      stableTime /
      REQUIRED_STABLE_TIME
    ) *
    100


  updateStableProgress(
    progress,
    `${midiToNoteName(
      midi
    )} を判定中`
  )


  if (
    stableTime <
    REQUIRED_STABLE_TIME
  ) {
    return
  }


  const noteKey =
    `${measuringMode}-${midi}`


  if (
    confirmedNotes.has(
      noteKey
    )
  ) {

    updateStableProgress(
      100,
      `${midiToNoteName(
        midi
      )} 認定済み ✓`
    )

    return
  }


  confirmedNotes.add(
    noteKey
  )


  if (
    measuringMode ===
    'limit'
  ) {

    if (
      limitLowestMidi === null ||
      midi <
        limitLowestMidi
    ) {

      limitLowestMidi =
        midi
    }


    if (
      limitHighestMidi === null ||
      midi >
        limitHighestMidi
    ) {

      limitHighestMidi =
        midi
    }


    document.querySelector(
      '#limitLowestNote'
    ).textContent =
      midiToNoteName(
        limitLowestMidi
      )


    document.querySelector(
      '#limitHighestNote'
    ).textContent =
      midiToNoteName(
        limitHighestMidi
      )
  }


  if (
    measuringMode ===
    'comfort'
  ) {

    if (
      comfortLowestMidi === null ||
      midi <
        comfortLowestMidi
    ) {

      comfortLowestMidi =
        midi
    }


    if (
      comfortHighestMidi === null ||
      midi >
        comfortHighestMidi
    ) {

      comfortHighestMidi =
        midi
    }


    document.querySelector(
      '#comfortLowestNote'
    ).textContent =
      midiToNoteName(
        comfortLowestMidi
      )


    document.querySelector(
      '#comfortHighestNote'
    ).textContent =
      midiToNoteName(
        comfortHighestMidi
      )
  }


  updateRangeKeys()


  updateStableProgress(
    100,
    `${midiToNoteName(
      midi
    )} を認定しました ✓`
  )


  renderRecommendations()
}


// ==========================================
// 音程表示
// ==========================================

function updatePitchDisplay(
  frequency
) {

  const smoothedFrequency =
    getSmoothedFrequency(
      frequency
    )


  const exactMidi =
    frequencyToMidi(
      smoothedFrequency
    )


  const midi =
    Math.round(
      exactMidi
    )


  const cents =
    frequencyToCents(
      smoothedFrequency,
      midi
    )


  document.querySelector(
    '#noteDisplay'
  ).textContent =
    midiToNoteName(
      midi
    )


  document.querySelector(
    '#frequencyDisplay'
  ).textContent =
    `${smoothedFrequency.toFixed(
      1
    )} Hz`


  highlightCurrentNote(
    midi
  )

  recordRange(
    midi,
    cents
  )

  addPitchPoint(
    smoothedFrequency
  )

  updatePractice(
    smoothedFrequency
  )


  const limitedCents =
    Math.max(
      -50,
      Math.min(
        50,
        cents
      )
    )


  document.querySelector(
    '#pitchIndicator'
  ).style.left =
    `${limitedCents + 50}%`


  const message =
    document.querySelector(
      '#pitchMessage'
    )


  if (
    Math.abs(cents) <= 8
  ) {

    message.textContent =
      '✓ 音程ぴったり'

    message.className =
      'pitch-message correct'

  } else if (
    cents < 0
  ) {

    message.textContent =
      `少し低い (${Math.round(
        cents
      )} cent)`

    message.className =
      'pitch-message warning'

  } else {

    message.textContent =
      `少し高い (+${Math.round(
        cents
      )} cent)`

    message.className =
      'pitch-message warning'
  }
}


// ==========================================
// マイク検出
// ==========================================

function detectPitch() {

  if (!running) {
    return
  }
  const frameTime = performance.now()
  // Mobile CPU and battery: analyze no faster than ~21 times/sec.
  if (frameTime - lastPitchAnalysisAt < PITCH_ANALYSIS_INTERVAL_MS) {
    animationId = requestAnimationFrame(detectPitch)
    return
  }
  lastPitchAnalysisAt = frameTime

  const buffer =
    new Float32Array(
      analyser.fftSize
    )


  analyser.getFloatTimeDomainData(
    buffer
  )


  const rms =
    calculateRms(
      buffer
    )


  updateVolumeMeter(
    rms
  )


  const frequency =
    yinPitchDetection(
      buffer,
      audioContext.sampleRate,
      micThreshold
    )


  const pitchConfidence = frequency > 0
    ? estimatePitchConfidence(buffer, audioContext.sampleRate, frequency)
    : 0
  if (frameTime - lastQualityFeedbackAt > 300) {
    const quality = document.querySelector('#pitchQualityStatus')
    if (quality) quality.textContent = frequency > 0
      ? pitchQualityFeedback(pitchConfidence)
      : (rms < micThreshold ? '声を出すと音程の安定度を表示します' : '音程を認識できません。周囲の音を減らしてください')
    lastQualityFeedbackAt = frameTime
  }

  if (
    frequency > 0 && pitchConfidence >= 0.33
  ) {

    const now =
      performance.now()


    const rawMidi =
      frequencyToMidi(
        frequency
      )


    if (
      lastRawMidi === null ||
      Math.abs(
        rawMidi -
        lastRawMidi
      ) >
      MAX_RAW_JUMP_SEMITONES
    ) {

      voiceCandidateStart =
        now

      frequencyHistory.length =
        0
    }


    lastRawMidi =
      rawMidi


    if (
      voiceCandidateStart !== null &&
      now -
        voiceCandidateStart >=
        VOICE_CONFIRM_TIME
    ) {

      lastValidPitchTime =
        now

      updatePitchDisplay(
        frequency
      )
    }

  } else {

    voiceCandidateStart =
      null

    lastRawMidi =
      null


    const silenceTime =
      performance.now() -
      lastValidPitchTime


    if (
      silenceTime > 200
    ) {

      frequencyHistory.length =
        0

      candidateMidi =
        null

      candidateStartTime =
        null

      clearCurrentNote()

      addGraphGap()


      document.querySelector(
        '#noteDisplay'
      ).textContent =
        '---'


      document.querySelector(
        '#frequencyDisplay'
      ).textContent =
        '--- Hz'


      document.querySelector(
        '#graphCurrentNote'
      ).textContent =
        '---'
    }
  }


  animationId =
    requestAnimationFrame(
      detectPitch
    )
}


// ==========================================
// マイク開始
// ==========================================

async function startMicrophone() {
  if (running || microphoneStarting) return
  microphoneStarting = true
  try {
    const noiseReduction = document.querySelector('#noiseReductionToggle')?.checked ?? true
    const input = await createMicrophoneInput({ noiseReduction })

    stream = input.stream
    audioContext = input.audioContext
    analyser = input.analyser
    microphone = input.microphone


    running = true

    frequencyHistory.length = 0

    pitchHistory.length = 0

    lastValidPitchTime =
      performance.now()
    lastPitchAnalysisAt = 0
    lastQualityFeedbackAt = 0

    voiceCandidateStart = null
    lastRawMidi = null


    document.querySelector(
      '#micButton'
    ).textContent =
      '⏹ マイク停止'


    document.querySelector(
      '#status'
    ).textContent =
      '声を「あーー」と伸ばしてください'


    detectPitch()

  } catch (error) {

    console.error(error)

    document.querySelector(
      '#status'
    ).textContent =
      error?.name === 'NotAllowedError'
        ? 'マイクが許可されていません。ブラウザの権限設定をご確認ください。'
        : error?.name === 'NotFoundError'
          ? 'マイクが見つかりません。接続を確認してください。'
          : 'マイクを使用できません。設定を確認して再試行してください。'
  } finally {
    microphoneStarting = false
  }
}


// ==========================================
// マイク停止
// ==========================================

function stopMicrophone() {

  if (measuringMode) {
    stopRangeMeasurement()
    return
  }

  stopMicrophoneInput()
}


// マイク入力だけを停止する共通処理
function stopMicrophoneInput() {

  running = false


  if (animationId) {

    cancelAnimationFrame(
      animationId
    )
  }


  releaseMicrophoneInput({ stream, audioContext })
  stream = null
  audioContext = null
  microphone = null
  analyser = null
  lastPitchAnalysisAt = 0
  const quality = document.querySelector('#pitchQualityStatus')
  if (quality) quality.textContent = 'マイク停止中'

  clearCurrentNote()

  frequencyHistory.length = 0

  voiceCandidateStart = null
  lastRawMidi = null


  document.querySelector(
    '#volumeBar'
  ).style.width =
    '0%'


  document.querySelector(
    '#volumePercent'
  ).textContent =
    '0%'


  document.querySelector(
    '#noteDisplay'
  ).textContent =
    '---'


  document.querySelector(
    '#frequencyDisplay'
  ).textContent =
    '--- Hz'


  document.querySelector(
    '#graphCurrentNote'
  ).textContent =
    '---'


  document.querySelector(
    '#micButton'
  ).textContent =
    '🎤 マイク開始'


  document.querySelector(
    '#status'
  ).textContent =
    'マイクを停止しました'
}


document.querySelector(
  '#micButton'
).addEventListener(
  'click',
  async () => {

    if (running) {

      stopMicrophone()

    } else {

      await startMicrophone()
    }
  }
)


// ==========================================
// 音域測定
// ==========================================

async function startRangeMeasurement(
  mode
) {

  if (!running) {

    await startMicrophone()
  }


  if (!running) {
    return
  }


  candidateMidi = null
  candidateStartTime = null

  confirmedNotes.clear()


  document.querySelector(
    '#limitRangeButton'
  ).classList.remove(
    'measuring'
  )

  document.querySelector(
    '#comfortRangeButton'
  ).classList.remove(
    'measuring'
  )


  measuringMode =
    mode
  trackUsageEvent('vocal_measurement_start', { measurement_mode: mode })

  if (
    mode === 'limit'
  ) {

    limitLowestMidi = null
    limitHighestMidi = null


    document.querySelector(
      '#limitLowestNote'
    ).textContent =
      '---'

    document.querySelector(
      '#limitHighestNote'
    ).textContent =
      '---'


    document.querySelector(
      '#limitRangeButton'
    ).classList.add(
      'measuring'
    )


    document.querySelector(
      '#limitRangeButton'
    ).textContent =
      '⏹ 限界音域の測定を終了'


    document.querySelector(
      '#comfortRangeButton'
    ).textContent =
      '😊 快適音域を測定'


    updateStableProgress(
      0,
      '低い声から高い声まで「あー」と伸ばしてください'
    )


    document.querySelector(
      '#status'
    ).textContent =
      '🔥 限界音域を測定中'
  }


  if (
    mode === 'comfort'
  ) {

    comfortLowestMidi = null
    comfortHighestMidi = null


    document.querySelector(
      '#comfortLowestNote'
    ).textContent =
      '---'

    document.querySelector(
      '#comfortHighestNote'
    ).textContent =
      '---'


    document.querySelector(
      '#comfortRangeButton'
    ).classList.add(
      'measuring'
    )


    document.querySelector(
      '#comfortRangeButton'
    ).textContent =
      '⏹ 快適音域の測定を終了'


    document.querySelector(
      '#limitRangeButton'
    ).textContent =
      '🔥 限界音域を測定'


    updateStableProgress(
      0,
      '楽に出せる低い声から高い声まで出してください'
    )


    document.querySelector(
      '#status'
    ).textContent =
      '😊 快適音域を測定中'
  }
}


// ==========================================
// 音域測定終了
// ==========================================

function stopRangeMeasurement() {

  if (!measuringMode) {
    return
  }


  const oldMode =
    measuringMode


  measuringMode = null

  stopMicrophoneInput()

  candidateMidi = null
  candidateStartTime = null


  document.querySelector(
    '#limitRangeButton'
  ).classList.remove(
    'measuring'
  )

  document.querySelector(
    '#comfortRangeButton'
  ).classList.remove(
    'measuring'
  )


  document.querySelector(
    '#limitRangeButton'
  ).textContent =
    '🔥 限界音域を測定'


  document.querySelector(
    '#comfortRangeButton'
  ).textContent =
    '😊 快適音域を測定'


  if (
    oldMode === 'limit' &&
    hasLimitRange()
  ) {

    document.querySelector(
      '#status'
    ).textContent =
      `🔥 限界音域：${midiToNoteName(
        limitLowestMidi
      )} 〜 ${midiToNoteName(
        limitHighestMidi
      )}`

  } else if (
    oldMode === 'comfort' &&
    hasComfortRange()
  ) {

    document.querySelector(
      '#status'
    ).textContent =
      `😊 快適音域：${midiToNoteName(
        comfortLowestMidi
      )} 〜 ${midiToNoteName(
        comfortHighestMidi
      )}`

  } else {

    document.querySelector(
      '#status'
    ).textContent =
      '音域測定を終了しました'
  }


  updateStableProgress(
    0,
    '測定が完了しました'
  )


  for (const [selector, midi] of [
    ['#limitLowestNote', limitLowestMidi],
    ['#limitHighestNote', limitHighestMidi],
    ['#comfortLowestNote', comfortLowestMidi],
    ['#comfortHighestNote', comfortHighestMidi]
  ]) {
    document.querySelector(selector).textContent =
      midi === null ? '---' : midiToNoteName(midi)
  }

  updateRangeKeys()

  saveRangeData()
  syncManualRangeForm()
  renderRecommendations()


  if (selectedSong) {

    showSongAnalysis(
      selectedSong
    )
  }

  const wasQuickMeasurement = quickMeasurementActive
  const measurementCompleted = oldMode === 'limit' ? hasLimitRange() : hasComfortRange()
  if (measurementCompleted) {
    trackUsageEvent('vocal_measurement_complete', { measurement_mode: oldMode })
    if (wasQuickMeasurement) trackUsageEvent('quick_measurement_complete')
  }
  if (wasQuickMeasurement) {
    resetQuickMeasurementUi()
  }

  renderResultSummary({
    scroll: wasQuickMeasurement,
  })
}


// ==========================================
// 音域ボタン
// ==========================================

document.querySelector(
  '#limitRangeButton'
).addEventListener(
  'click',
  async () => {

    if (
      measuringMode ===
      'limit'
    ) {

      stopRangeMeasurement()

    } else {

      await startRangeMeasurement(
        'limit'
      )
    }
  }
)


document.querySelector(
  '#comfortRangeButton'
).addEventListener(
  'click',
  async () => {

    if (
      measuringMode ===
      'comfort'
    ) {

      stopRangeMeasurement()

    } else {

      await startRangeMeasurement(
        'comfort'
      )
    }
  }
)


// ==========================================
// リセット
// ==========================================

document.querySelector(
  '#resetRange'
).addEventListener(
  'click',
  () => {

    activeRangePreset = null
    const restoreButton = document.querySelector('#clearSampleRange')
    if (restoreButton) restoreButton.hidden = true
    document.querySelectorAll('[data-range-preset]').forEach(b=>b.setAttribute('aria-pressed','false'))
    measuringMode = null

    limitLowestMidi = null
    limitHighestMidi = null

    comfortLowestMidi = null
    comfortHighestMidi = null

    candidateMidi = null
    candidateStartTime = null

    confirmedNotes.clear()
localStorage.removeItem(
  RANGE_STORAGE_KEY
)
    syncManualRangeForm()
    resetQuickMeasurementUi()
    document.querySelector('#resultSummaryCard')?.classList.add('hidden')

    document.querySelector(
      '#limitLowestNote'
    ).textContent =
      '---'

    document.querySelector(
      '#limitHighestNote'
    ).textContent =
      '---'

    document.querySelector(
      '#comfortLowestNote'
    ).textContent =
      '---'

    document.querySelector(
      '#comfortHighestNote'
    ).textContent =
      '---'


    document.querySelector(
      '#limitRangeButton'
    ).textContent =
      '🔥 限界音域を測定'

    document.querySelector(
      '#comfortRangeButton'
    ).textContent =
      '😊 快適音域を測定'


    document.querySelector(
      '#limitRangeButton'
    ).classList.remove(
      'measuring'
    )

    document.querySelector(
      '#comfortRangeButton'
    ).classList.remove(
      'measuring'
    )


    updateRangeKeys()

    renderRecommendations()


    if (selectedSong) {

      showSongAnalysis(
        selectedSong
      )
    }


    document.querySelector(
      '#status'
    ).textContent =
      '音域をリセットしました'
  }
)


// ==========================================
// 起動
// ==========================================

// The song catalog is loaded independently from the microphone and graph controls.
const karaokeExtras = initKaraokeExtras({
  getSongs: () => SONGS,
  getFavorites: getFavoriteKeys,
  openSong: showSongAnalysis,
  trackEvent: trackUsageEvent,
})
smartTools = initKaraokeSuperpowers({
  getSongs: () => SONGS,
  getRange: () => ({limitLowestMidi,limitHighestMidi,comfortLowestMidi,comfortHighestMidi}),
  getSelectedSong: () => selectedSong,
  openSong: showSongAnalysis,
  refreshSetlist: () => karaokeExtras.refresh(),
  trackEvent: trackUsageEvent,
})

document.querySelectorAll('.collapsible-panel').forEach(panel => {
  panel.addEventListener('toggle', () => {
    if (panel.open) resizeCanvas()
  })
})

// 検索欄
async function initializeSongCatalog() {
  if (catalogInitialization) return catalogInitialization
  catalogInitialization = (async () => {
    const input = document.querySelector('#songSearch')
    const results = document.querySelector('#songSearchResults')
    try {
      const module = await import('./songs-ui.js')
      SONGS = module.SONGS
      const count = document.querySelector('#songCatalogCount')
      if (count) {
        const sourced = SONGS.filter(song => song.rangeVerified === true && Number.isFinite(song.minMidi) && Number.isFinite(song.maxMidi)).length
        count.textContent = SONGS.length.toLocaleString('ja-JP') + '曲から検索できます（音域確認済み ' + sourced.toLocaleString('ja-JP') + '曲）'
      }
      renderPopularSongs()
      const renderSearchResults = initSongSearch({
        songs: SONGS,
        onSongSelected: showSongAnalysis,
        getSongPageHref,
        getSongNotes: loadKaraokeNotes,
        getSongAnalysis: song => hasAnyRange()
          ? calculateSongKey(song, {limitLowestMidi,limitHighestMidi,comfortLowestMidi,comfortHighestMidi})
          : null,
        getSongFit: song => {
          if (!hasAnyRange()) return false
          const result = calculateSongKey(song, {
            limitLowestMidi, limitHighestMidi,
            comfortLowestMidi, comfortHighestMidi,
          })
          return Boolean(result && (result.fitsComfort || result.fitsLimit))
        },
      })
      renderSearchResults('')
      renderPersonalSongs()
      karaokeExtras.refresh()
      renderRecommendations()
      const linkedSongId = new URLSearchParams(window.location.search).get('song')
      if(linkedSongId) {
        const linkedSong=SONGS.find(song=>String(song.id)===linkedSongId)
        if(linkedSong) {
          showSongAnalysis(linkedSong)
        } else {
          const notice=document.querySelector('#songFilterSummary')
          if(notice)notice.textContent='指定した曲が見つかりません。曲名で検索してください。'
        }
      }
    } catch (error) {
      console.error('Song catalog could not be loaded', error)
      if (results) results.textContent = '曲データを読み込めませんでした。通信環境を確認して再読み込みしてください。'
    } finally {
      if (input) input.disabled = false
    }
  })()
  return catalogInitialization
}

function focusMainSongSearch(query = null) {
  const search = document.querySelector('#songSearch')
  if (!search) return
  if (query !== null) search.value = query
  initializeSongCatalog().then(()=>{
    search.dispatchEvent(new Event('input',{bubbles:true}))
    search.scrollIntoView({behavior:'smooth',block:'center'})
    search.focus({preventScroll:true})
  })
}
document.querySelector('#heroSongSearchForm')?.addEventListener('submit',event=>{
  event.preventDefault()
  const query=document.querySelector('#heroSongSearchInput')?.value?.trim() ?? ''
  focusMainSongSearch(query)
  trackUsageEvent('hero_song_search',{has_query:query?'yes':'no'})
})
document.querySelector('#heroFocusSongSearch')?.addEventListener('click',()=>focusMainSongSearch())

const familiarPanel=document.querySelector('#familiar')
async function startFamiliar(){
 if(!familiarPanel.open||familiarPanel.dataset.loading)return
 familiarPanel.dataset.loading='1'
 const notice=familiarPanel.querySelector('p')
 try{
  const [feature]=await Promise.all([import('./familiar.js'),initializeSongCatalog()])
  if(!SONGS.length)throw Error('empty catalog')
  feature.mount(familiarPanel,SONGS,()=>karaokeExtras.refresh(),showSongAnalysis,trackUsageEvent)
  notice.remove()
 }catch(error){
  familiarPanel.querySelector('.ff')?.remove()
  delete familiarPanel.dataset.loading
  notice.textContent='読み込みに失敗しました。ページを更新してください。'
  console.error(error)
 }
}
familiarPanel.addEventListener('toggle',startFamiliar)
if(location.hash==='#familiar'){familiarPanel.open=true;familiarPanel.scrollIntoView()}
const catalogInput = document.querySelector('#songSearch')
if (catalogInput) catalogInput.disabled = true
document.querySelector('#songSearchResults').textContent = '曲データを読み込み中...'
if (new URLSearchParams(location.search).has('search') ||
    new URLSearchParams(location.search).has('song')) {
  initializeSongCatalog()
} else if ('requestIdleCallback' in window) {
  window.requestIdleCallback(() => initializeSongCatalog(), {timeout: 900})
} else {
  setTimeout(() => initializeSongCatalog(), 80)
}

function syncManualRangeForm() {
  for(const [selector,value] of [
    ['#manualLimitLow',limitLowestMidi],['#manualLimitHigh',limitHighestMidi],
    ['#manualComfortLow',comfortLowestMidi],['#manualComfortHigh',comfortHighestMidi],
  ]) {
    const input=document.querySelector(selector)
    if(input)input.value=value===null?'':String(value)
  }
}
document.querySelector('#applyManualRange')?.addEventListener('click',()=>{
  const feedback=document.querySelector('#manualRangeFeedback')
  const value=selector=>document.querySelector(selector)?.value??''
  let input
  try {
    input=validateManualRanges({
      limitLow:value('#manualLimitLow'),limitHigh:value('#manualLimitHigh'),
      comfortLow:value('#manualComfortLow'),comfortHigh:value('#manualComfortHigh')
    })
  } catch(error) {
    feedback.textContent=error.message
    return
  }
  if(measuringMode)stopRangeMeasurement()
  else if(running)stopMicrophone()
  limitLowestMidi=input.limitLowestMidi
  limitHighestMidi=input.limitHighestMidi
  comfortLowestMidi=input.comfortLowestMidi
  comfortHighestMidi=input.comfortHighestMidi
  confirmedNotes.clear()
  for(const [selector,midi] of [
    ['#limitLowestNote',limitLowestMidi],['#limitHighestNote',limitHighestMidi],
    ['#comfortLowestNote',comfortLowestMidi],['#comfortHighestNote',comfortHighestMidi],
  ]) document.querySelector(selector).textContent=midi===null?'---':midiToNoteName(midi)
  updateRangeKeys()
  saveRangeData()
  renderRecommendations()
  renderResultSummary()
  if(selectedSong)showSongAnalysis(selectedSong)
  syncManualRangeForm()
  feedback.textContent='手入力の音域を保存しました。おすすめ曲と曲診断に反映します。'
  trackUsageEvent('manual_range_saved')
  initializeSongCatalog()
})


function refreshDisplayedRanges() {
  for (const [id, midi] of [
    ['#limitLowestNote',limitLowestMidi], ['#limitHighestNote',limitHighestMidi],
    ['#comfortLowestNote',comfortLowestMidi], ['#comfortHighestNote',comfortHighestMidi],
  ]) {
    const node = document.querySelector(id)
    if (node) node.textContent = Number.isFinite(midi) ? midiToNoteName(midi) : '---'
  }
  syncManualRangeForm()
  updateRangeKeys()
  renderRecommendations()
  renderResultSummary()
  if (selectedSong) showSongAnalysis(selectedSong)
}
function updatePresetButtons() {
  document.querySelectorAll('[data-range-preset]').forEach(button=>{
    button.setAttribute('aria-pressed', String(button.dataset.rangePreset === activeRangePreset?.id))
  })
  const restore = document.querySelector('#clearSampleRange')
  if (restore) restore.hidden = !activeRangePreset
}
function applyRangePreset(id) {
  const preset = RANGE_PRESETS.find(p=>p.id===id)
  if (!preset) return
  if (measuringMode) stopRangeMeasurement()
  else if (running) stopMicrophone()
  activeRangePreset = preset
  limitLowestMidi = preset.low - 3
  limitHighestMidi = preset.high + 2
  comfortLowestMidi = preset.low
  comfortHighestMidi = preset.high
  confirmedNotes.clear()
  refreshDisplayedRanges()
  updatePresetButtons()
  document.querySelector('#presetStatus').textContent =
    preset.label + 'の仮の声域を適用中。実測値ではなく、この端末には保存しません。'
  document.querySelector('#status').textContent = '体験用の声域です。マイクで測定すると実際の声域に切り替わります。'
  trackUsageEvent('range_sample_preview',{preset_id:preset.id})
  initializeSongCatalog()
  document.querySelector('#resultSummaryCard')?.scrollIntoView({behavior:'smooth',block:'center'})
}
function clearRangePreset() {
  if (!activeRangePreset) return
  const stored = loadRangeDataFromStorage()
  activeRangePreset = null
  limitLowestMidi = stored?.limitLowestMidi ?? null
  limitHighestMidi = stored?.limitHighestMidi ?? null
  comfortLowestMidi = stored?.comfortLowestMidi ?? null
  comfortHighestMidi = stored?.comfortHighestMidi ?? null
  refreshDisplayedRanges()
  updatePresetButtons()
  document.querySelector('#presetStatus').textContent = stored
    ? '保存済みの音域に戻しました。'
    : '体験を終了しました。測定して自分の声域を確認できます。'
  document.querySelector('#status').textContent = stored ? '保存した音域を復元しました' : '声を測定してください'
}
document.querySelectorAll('[data-range-preset]').forEach(button=>{
  button.addEventListener('click',()=>applyRangePreset(button.dataset.rangePreset))
})
document.querySelector('#clearSampleRange')?.addEventListener('click',clearRangePreset)

function renderPitchChallenge() {
  const entries=loadChallenge()
  const done=entries.length
  const bar=document.querySelector('#pitchChallengeProgress')
  if(bar)bar.value=done
  document.querySelector('#pitchChallengeCount').textContent=done+' / 7日完了'
  const step=PRACTICE_STEPS[Math.min(done,PRACTICE_STEPS.length-1)]
  document.querySelector('#pitchChallengeTask').textContent=done===7?'🎉 7日間のチャレンジ達成！':step.title
  document.querySelector('#pitchChallengeDescription').textContent=done===7?
    'お疲れさまでした。無理のないペースで続けてください。':step.detail
  const button=document.querySelector('#pitchChallengeComplete')
  if(button) {
    const allowed=canCompleteChallenge(entries)
    button.disabled=!allowed
    button.textContent=done===7?'7日間達成！':allowed?'今日の練習を記録する':'今日の分は記録済み'
  }
}
document.querySelector('#pitchChallengeComplete')?.addEventListener('click',()=>{
  const result=completeChallengeDay()
  document.querySelector('#pitchChallengeFeedback').textContent=result.saved?
    '今日の練習を記録しました。次の練習は明日以降です。':
    '今日は記録済み、または7日間を達成済みです。'
  if(result.saved)trackUsageEvent('pitch_challenge_day_complete',{day_number:result.completed})
  renderPitchChallenge()
})
document.querySelector('#pitchChallengeOpenPractice')?.addEventListener('click',()=>{
  const panel=document.querySelector('#pitchPracticePanel')
  if(panel) {
    panel.open=true
    panel.scrollIntoView({behavior:'smooth',block:'center'})
  }
})
document.querySelector('#pitchChallengeReset')?.addEventListener('click',()=>{
  if(!confirm('7日間の練習記録を最初からやり直しますか？'))return
  const success=resetChallenge()
  document.querySelector('#pitchChallengeFeedback').textContent=success?'進捗をリセットしました。':'リセットできませんでした。'
  renderPitchChallenge()
})
renderPitchChallenge()

document.querySelector('#quickMeasureButton')?.addEventListener('click', startQuickMeasurement)

document.querySelector('#shareRangeResult')?.addEventListener('click', shareRangeResult)

document.querySelector('#favoriteSelectedSong')?.addEventListener('click', () => {
  if (selectedSong) toggleFavoriteSong(selectedSong)
})
document.querySelector('#saveKaraokeSong')?.addEventListener('click', () => {
  if (!selectedSong) return
  const status = document.querySelector('#karaokeSongStatus')?.value
  const key = Number(document.querySelector('#karaokeSongKey')?.value)
  const saved = saveKaraokeNote(songIdentity(selectedSong),status,key)
  document.querySelector('#karaokeSongFeedback').textContent =
    saved ? '記録を保存しました' : '保存できませんでした。端末の空き容量や設定をご確認ください。'
  if (saved) {
    renderKaraokeSavedSongs()
    renderResumeSong()
    karaokeExtras.refresh()
    showKaraokeNoteForm(selectedSong)
    smartTools?.onSaved(selectedSong,status,key)
    smartTools?.selectSong(selectedSong)
    document.dispatchEvent(new Event('kimikey:karaoke-note-changed'))
    trackUsageEvent('karaoke_note_saved')
  }
})
document.querySelector('#deleteKaraokeSong')?.addEventListener('click', () => {
  if (!selectedSong) return
  const done = removeKaraokeNote(songIdentity(selectedSong))
  if (done) {
    showKaraokeNoteForm(selectedSong)
    renderKaraokeSavedSongs()
    renderResumeSong()
    karaokeExtras.refresh()
    document.dispatchEvent(new Event('kimikey:karaoke-note-changed'))
    document.querySelector('#karaokeSongFeedback').textContent = 'この曲の記録を削除しました'
    smartTools?.selectSong(selectedSong)
  }
})
document.querySelector('#exportKaraokeNotes')?.addEventListener('click', () => {
  const blob = new Blob([karaokeNotesCsv()], {type:'text/csv;charset=utf-8'})
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'kimikey-karaoke-notes.csv'
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
})
document.querySelector('#noiseReductionToggle')?.addEventListener('change', () => {
  if (running) document.querySelector('#status').textContent =
    'ノイズ軽減の設定は次にマイクを開始したときから反映します'
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && running) stopMicrophone()
})

document.querySelector('#scrollToRecommendations')?.addEventListener('click', () => {
  trackUsageEvent('result_to_recommendations', {from:'result_card'})
  document.querySelector('#recommendations')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
})

document.querySelector('#resumeSongButton')?.addEventListener('click', () => {
  if (!resumeSong) return
  trackUsageEvent('saved_song_reopened',{saved_area:'home_resume'})
  showSongAnalysis(resumeSong)
})
document.querySelector('#resumeFindSongs')?.addEventListener('click', () => {
  const search = document.querySelector('#songSearch')
  search?.scrollIntoView({behavior:'smooth',block:'center'})
  search?.focus({preventScroll:true})
  trackUsageEvent('resume_to_song_search')
})
document.querySelector('#backToSongSearch')?.addEventListener('click',()=>{
  const input=document.querySelector('#songSearch')
  input?.scrollIntoView({behavior:'smooth',block:'center'})
  input?.focus({preventScroll:true})
  trackUsageEvent('analysis_back_to_search')
})
document.querySelector('#scrollToSongSearch')?.addEventListener('click', () => {
  trackUsageEvent('result_to_song_search', {from:'result_card'})
  const input = document.querySelector('#songSearch')
  input?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  setTimeout(() => input?.focus(), 350)
})

document.querySelector('#moreRecommendationsButton')?.addEventListener('click', () => {
  recommendationDisplayCount = recommendationDisplayCount <= 5 ? 20 : 5
  renderRecommendations()
})

renderPersonalSongs()
updateSelectedSongActions()

// 前回の音域を読み込み
const restoredRange =
  loadRangeData()


if (restoredRange) {

  updateSavedRangeDisplay()
  renderResultSummary()
  syncManualRangeForm()

} else {

  renderRecommendations()

}


// ピアノ音源
initPiano({ frequencyToMidi, midiToNoteName, onPracticeNote: midi => { if (practiceMode) setTargetNote(midi) } })


requestAnimationFrame(
  () => {

    resizeCanvas()

    graphLoop()

  }
)
