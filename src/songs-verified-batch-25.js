import {applyRecheck} from './rechecked-ranges.js'
// 出典確認済み音域 第25弾
// 音域未確認だった2026年の人気曲から、公開情報で最低音・最高音を確認できた5曲を追加します。
// 再照合した曲は地声と裏声の高い方を採用し、両方の値を保持します。

export const VERIFIED_RANGE_BATCH_25 = [
  { artist: "YOASOBI", title: "咲き誇れ", lowLabel: "mid1E", highLabel: "hiF#", rangeVerified: true, rangeSource: "https://w.atwiki.jp/saikouon_dokoda/pages/1077.html" },
  { artist: "Da-iCE", title: "うららか", lowLabel: "mid1B", highLabel: "hiD", rangeVerified: true, rangeSource: "https://w.atwiki.jp/saikouon_dokoda/pages/1250.html" },
  { artist: "Mrs. GREEN APPLE", title: "Variety", lowLabel: "mid1A#", highLabel: "hiD#", rangeVerified: true, rangeSource: "https://w.atwiki.jp/saikouon_dokoda/pages/1041.html" },
  { artist: "Mrs. GREEN APPLE", title: "ア・ポステリオリ", lowLabel: "lowD#", highLabel: "hiE", rangeVerified: true, rangeSource: "https://w.atwiki.jp/saikouon_dokoda/pages/1041.html" },
  { artist: "Mrs. GREEN APPLE", title: "本と彗星", lowLabel: "mid1A#", highLabel: "hiE", rangeVerified: true, rangeSource: "https://w.atwiki.jp/saikouon_dokoda/pages/1041.html" },
].map(applyRecheck)
