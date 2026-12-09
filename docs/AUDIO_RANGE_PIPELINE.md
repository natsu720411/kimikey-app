# 独自音域の作成・確認・登録
管理者向けのローカル作業。音源・非公開許諾書類・作業マニフェストはGitHubに置かない。5,000曲までの不足曲を対象にする。
1. npm run audio:priority -- C:/private/priority.json で未登録曲リストを出力。需要CSVの件数順、同数なら保存済み公式チャート（新しい日付・上位順位を優先）、それもなければ歌手・曲名順。出力の priorityReason、chartDate、chartRank で根拠を区別する。チャートは過去の人気の参考で、検索需要や音域の証拠ではない。
2. 権利者から全曲・原キーの音源と解析・商用サイトでの結果公開の許諾を得る。市販購入やストリーミング契約だけで許諾済みと判断しない。自作曲、権利者提供ステム、許諾明示音源が候補。MUSDB18は教育用途限定なので無許諾の商用登録には使わない (https://zenodo.org/records/1117372)。
3. 単独ボーカルがない場合は、別途インストールしたDemucsとFFmpegを使用できる。DemucsコードはMITだがモデル重みの利用条件と音源の権利は別途確認。CPU実行可能だが時間・容量が必要。モデルを同梱せず、有料APIなし。
   - python scripts/separate-vocals.py C:/private/authorized.json C:/private/stems --model-rights-confirmed
   - 出力は分離候補。伴奏漏れ・複数声・原音とのタイミングを確認後、isolatedVocalをtrueにする。分離機能そのものはローカル環境での実機テスト未実施。
4. npm run analyze:audio -- C:/private/stems/separated-review-manifest.json C:/private/drafts.json で候補を生成。単独ボーカルWAVの既存マニフェストにも対応。
5. draftsの最低音・最高音時刻、短い音・周期性・オクターブ候補・分離残差を元音源と照合。qualityFlagsは誤りの警告であり、完全なオクターブ判定ではない。docs/audio-range-review.example.jsonをコピーし、確認済み音域と音源SHA256、公開可能な出典・権利情報、レビュー項目を記入する。
6. npm run register:audio -- C:/private/reviewed.json C:/private/review-report.json で乾式確認。全件OKの場合のみ、別名のレポートを指定して末尾に --apply を付ける。音源を再解析してハッシュ・音域・既存データの重複を確認し、登録ファイルをローカル更新する。音声や非公開の許諾情報は登録ファイルに含めない。公開出典の記述に個人情報を含めないこと。
7. npm run build で検証。差分レビューしてからGitHubコミット。独自解析の曲ページには独自解析と明記し、確認記録のURLを掲載する。
現時点では合成音とレビューゲートのテストのみ。対象楽曲の許諾済み音源は未提供で、4,147曲の既存データは変更しない。

## YouTube候補検索と2方式照合
- npm run audio:priority -- C:/private/priority.json
- npm run audio:youtube -- C:/private/priority.json C:/private/youtube-lookup.json
  未確認曲の検索リンクのみ生成。APIキー不要。動画候補の公式・原曲性・権利は未確認。
- YouTube Data API v3を有効にし、ローカル環境変数 YOUTUBE_API_KEY にキーを設定した場合のみ、別名出力を指定して末尾に --api を付ける。YOUTUBE_SEARCH_LIMIT の既定50、最大100回/実行。日次割当を確認し、再実行の回数に注意する。429/403で停止。APIデータはローカル管理し30日以内に更新または削除する。キーを公開・コミットしない。任意のチャンネル許可リストはアーティスト名→人が確認したチャンネルID配列のJSON。候補はカバー・ライブ・短縮版などを警告するが、自動確定しない。
- https://developers.google.com/youtube/data/reference/rest/v3/search/list と https://developers.google.com/youtube/terms/developer-policies に従う。音声取得・分離のためにYouTube APIを使用しない。適切に別途入手した音源のみローカル処理する。
- YIN法と正規化自己相関法を全曲で比較し、最低音/最高音の一致・不一致と第2方式の候補時刻を保存。不一致は警告。どちらも周期性を利用するため誤検出の相関はあり得る。確認登録では reviewedMethodAgreement を明示する。候補を機械的に確定しない。
- API未設定のため実検索APIの通信検証は未実施。既存の音域数は変更しない。

## 追加の作業効率化
- 週次SEO監査の公式Google API出力から、完全一致する曲詳細ページのGSC表示回数・GA4音域リクエスト件数を別指標として優先順位に反映する。検索語や利用者IDは音域キューに入れない。GSCは既存改善候補の抽出条件、GA4は最大500行・曲ページ内イベントのみであり、需要の全量ではない。取得できない場合は保存済みチャート等へフォールバック。
- `node scripts/split-audio-queue.mjs C:/private/priority.json C:/private/batches 25` で最大100曲ずつ分割する。各ファイルは既存の analyze:audio に入力できる。中断時は未処理バッチを実行する。ファイルの相対パスは元マニフェスト基準の絶対パスへ変換するため、出力は非公開のまま扱う。
- 2方式の端点が同じ音でも根拠時刻が離れている場合、安定率の差が20ポイント超の場合に要確認警告を追加する。精度向上は未評価であり、地声・裏声の自動判定や短い音の確定は行わない。
- 日次人気曲更新の照合対象を統合カタログ全体に拡張。ランキングの新規曲登録や音域確定は別途確認が必要。
