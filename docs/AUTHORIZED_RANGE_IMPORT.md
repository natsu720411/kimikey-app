# 許諾済み音域CSV（管理者向け）
許諾取得前は実データを登録しない。無料・商用公開・一括利用・出典条件を人が確認する。CSVはUTF-8（BOM可）、必須列 artist,title,low,high,source_url、任意列 chest_low,chest_high,falsetto_high。low/highは曲全体の確認済み上下限。声区不明は空欄。音階表記はmid1C等またはC3等。数値のみのMIDIや曖昧な記述は拒否する。
非公開の許諾JSON: confirmed,commercialPublication,bulkReuse,freeOfCharge をすべて true とするのは実際の許諾確認後のみ。provider（公開名）、privateEvidence（非公開の記録参照）、publicPermissionId（個人情報のない管理番号）、hosts（許可された出典ホスト名の配列）を指定。個別曲のHTTPS URL必須。許諾証跡と入力CSVはGitHubに置かない。出典条件がこの形式で満たせない場合は適用しない。
npm run range:import -- C:/private/input.csv C:/private/permission.json C:/private/review.json
乾式レポートを確認し、必要な修正を行う。新規行のみ追記するには新規レポート名で末尾に --apply を追加。既存行は一致でも上書きせず、相違はconflictsに記録して適用を拒否する。既存曲への声区補足は別途人がレビューする。容量上限は既存バッチ34の2500件。適用後にnpm run build、差分確認、コミット。音源やデータの自動取得は実施しない。
地声上下限の比較は実際の裏声区間を地声で歌える保証ではない。声区の欠損を総音域から推定しない。空欄は未確認であり「裏声なし」ではない。
