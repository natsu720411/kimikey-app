# 音源の確保と独自音域の実音声検証

2026-12-09。既存確認済み4,147曲、5,000曲まで853曲。対象曲の利用許諾済み原曲は今回確保できていない。音域登録数の変更なし。

## 音源調達候補
- 日本レコード協会の許諾窓口: https://www.riaj.or.jp/leg/list/
- 音楽権利情報検索ナビ: https://www.minc.or.jp/minc/search
- aiko: ポニーキャニオンのディスコグラフィー https://www.ponycanyon.co.jp/artist/30059900/album 、窓口 https://www.ponycanyon.biz/contact/rights/
- SUPER BEAVER: ソニー・ミュージックのディスコグラフィー https://www.sonymusic.co.jp/artist/superbeaver/discography/ 、窓口 https://www.sonymusic.co.jp/page/support_application
- DECO*27: OTOIRO公式 https://otoiro.co.jp/creator/deco27/ 、窓口 https://otoiro.co.jp/contact/ 。公開インストはボーカル解析の原曲代替にしない。
- ユニバーサルミュージックの窓口 https://license.universal-music.co.jp/ 。曲ごとの版・原盤権者は別途確認する。
- 文化庁のFAQ https://www.bunka.go.jp/seisaku/bunka_gyosei/kibankyoka/faq/index.html ：著作権法30条の4の非享受目的の情報解析は適用される場合がある。個別の利用態様、権利者の利益、入手経路・契約、聴取による検証と公開結果等は別途確認。無条件で全曲を収集できるという意味ではない。

音源・既存測定値の提供、または解析目的での利用条件と結果の公開可否を照会する。費用・条件が未確定のため自動で申請・購入しない。需要CSV（reports/range-demand.csv）はヘッダーのみ。現状の優先順位は需要実測ではない。

## 実音声スモークテスト
VocalSet v1.2: Julia Wilkins, Prem Seetharaman, Alison Wahl, Bryan Pardo (2018), VocalSet: A Singing Voice Dataset, https://doi.org/10.5281/zenodo.1442513, CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ 。
取得元: https://github.com/mblackman/vocalset-vowel-voicebanks/tree/main/source/vocalset （同リポジトリの source/ATTRIBUTION.md で原音声の出典を確認）。原音声は保存・公開・コミットせず、既存の core.js（59488e4201a6af5a72a419adab6957cb35b10b40）を実行した測定結果だけ記録。

| ファイル | Git blob SHA | 秒 | 最低音候補 | 最高音候補 | 安定音割合 | 品質警告 |
|---|---|---:|---|---|---:|---|
| f7_long_straight_u.wav | 51c464f6fddc49ba8f8dfe6af4be1ee3b94ef8ac | 6.243 | mid2C | hiF# | 13.2% | low-short-support, high-short-support, low-stable-coverage |
| m4_long_straight_u.wav | 97f88131449a7cebece780a26797dd2184fd6687 | 6.457 | mid1C | mid2F | 63.2% | なし |
| f6_long_straight_i.wav | d99f3fa2dd71c08cadf3a85aaa2c745da84018a1 | 6.646 | mid2C | hiF | 46.4% | なし |

3ファイルとも44.1kHz、needs-review、rangeVerified=false。正解ラベルと照合していないため、精度評価や原曲の音域確定ではない。Annotated-VocalSet（https://zenodo.org/records/7061507）を使う次段階では対応する音源・注釈・版を照合して評価する。

## 問い合わせ文案（未送信）
件名：楽曲の音域解析および測定結果の公開に関するご相談

音域診断サイト「キミキー」（https://kimikey-app.vercel.app/）を運営しております。貴社管理の楽曲について、正規音源から最低音・最高音を分析し、その数値と曲名・アーティスト名・出典のみをウェブサイト上に掲載することを検討しています。音源や歌詞の公開、配布、ダウンロード提供は行いません。解析に伴うボーカル分離と確認目的の聴取、広告等による収益化を含むサイト上での測定値公開について、必要な利用条件・手続き・費用、提供可能な音源または既存音域データの有無をご教示いただけますでしょうか。無料での利用が難しい場合も、まず条件を伺えれば幸いです。どうぞよろしくお願いいたします。
