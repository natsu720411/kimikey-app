# キミキー収益化の設定

## 楽天・Amazonアフィリエイト
- 登録・承認された提携リンクだけを使用してください。未承認リンクや別サイト向けの部品リンクは使いません。
- Vercel のプロジェクト kimikey-app の環境変数に以下のURLを設定して再デプロイすると、/karaoke-gear-guide/ の該当カテゴリのリンクが PR 表示に変わります。
  - KIMIKEY_AFFILIATE_MIC_URL
  - KIMIKEY_AFFILIATE_HEADPHONES_URL
  - KIMIKEY_AFFILIATE_POP_URL
  - KIMIKEY_AFFILIATE_STAND_URL
- 対応URL: https://hb.afl.rakuten.co.jp/ またはAmazon.co.jpのtag付き正式アソシエイトURL。空欄なら非収益の一般的な商品検索リンクです。
- 個別商品の価格・レビュー・効能は確認できる資料なしに表示しません。

## AdSense
- サイト審査と広告枠の設定はGoogle AdSenseの規約に従ってください。
- 承認済みのAdSenseサイトに割り当てられたpub-から始まるIDを Vercel の KIMIKEY_ADSENSE_PUBLISHER_ID に設定した場合のみ、ビルド時にpublic/ads.txtを生成します。
- ads.txt の生成だけでは広告は配信されません。審査・広告タグ導入・プライバシー対応が必要です。未承認時は空の広告枠を表示しません。

## 効果測定
GA4の gear_outbound_click イベントでカテゴリと提携リンクかどうかだけを記録し、商品を購入した・収益が発生したと推定しません。

この実装では実際のアフィリエイト契約・AdSense承認や報酬発生の確認はしていません。
