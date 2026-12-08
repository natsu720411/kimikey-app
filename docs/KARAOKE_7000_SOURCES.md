# キミキー 7,000曲検索カタログの出典と品質管理

- 目標：実際に検索できる **7,000組の曲名・アーティスト**。元の2,010曲は保持。追加は音域未確認の検索専用曲とする。
- 元データ：公開リポジトリ [ghkim887/karaoke-search](https://github.com/ghkim887/karaoke-search)、Gitコミット 3c34677bb4fc0e63a8f39f451cd7dd6601002f7d の apps/web/public/data/songs.json。同リポジトリのMITライセンス（Copyright (c) 2026 ghkim887）に基づき、楽曲名、アーティスト、参照元URLのみ使用。楽曲の歌詞、録音、画像はコピーしない。
- 約26,660件の公開カラオケメタデータから、出典URLとカラオケ番号がある曲だけを抽出。リリース年や音域は推測しない。
- 既存の曲名＋アーティストを正規化して表記揺れによる重複を減らし、既存の楽曲IDを維持する。元データに別名が含まれる場合は「｜」より前の一次表記を優先。明らかなアニメ OP/ED/OST注記だけは除外。
- 元の2,010曲に対し、最大4,990曲を src/songs-karaoke-expansion.js に生成。未知の曲は rangeVerified:false, catalogOnly:true を必須とし、最低音・最高音を作らない。
- scripts/import-karaoke-7000.mjs でソースのGit SHAを固定し、初回Vercelビルドで取得。GitHub Actions が一度保存したデータをリポジトリにコミットした後はビルドでの外部リクエストを不要にする。ソース障害で未達の時にはビルドを失敗させ、実際に7,000曲未達でも達成表示することを防止する。
- 変更を把握する監査：scripts/check-7000-catalog.mjs、scripts/tests/import-karaoke-7000.test.mjs。7,000曲のUIデータ、重複、元データ出典、音域未検証の区別をチェック。
- 公開曲数が増えても **音域確認済みは1,886曲のまま**。確認済みの曲だけでおすすめキーを計算し、確認できない曲は「音域未確認」と表示する。
- ライセンス：元リポジトリは [MIT LICENSE](https://github.com/ghkim887/karaoke-search/blob/main/LICENSE)。各データに元ページへの参照URLを残す。出典を確認できない新規曲は登録しない。
