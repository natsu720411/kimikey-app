import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
const pub=path.join(root,'public')
const SITE='https://kimikey-app.vercel.app'
const escape=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const products=[
 {id:'mic',title:'USBマイク',query:'USB マイク 歌 録音',body:'スマホやPCで練習の声を録音する用途。端末に接続できるか、マイク入力方式を確認しましょう。'},
 {id:'headphones',title:'モニターヘッドホン',query:'モニター ヘッドホン 歌 練習',body:'自分の声と伴奏を聞き分けたい場合に。装着感、接続端子、周囲の音の聞こえ方を比べましょう。'},
 {id:'pop',title:'ポップガード',query:'ポップガード マイク',body:'録音時の吹かれ音対策。使用するマイクに取り付けられるサイズか確認しましょう。'},
 {id:'stand',title:'マイクスタンド',query:'マイクスタンド 卓上',body:'姿勢を安定させるために。設置スペース、固定方式、マイクとの互換性を確認しましょう。'},
]
function getAffiliateUrl(id){
 const value=process.env['KIMIKEY_AFFILIATE_'+id.toUpperCase()+'_URL']?.trim()
 if(!value)return null
 try {
  const url=new URL(value)
  if(url.protocol!=='https:'||!['hb.afl.rakuten.co.jp','www.amazon.co.jp','amazon.co.jp'].includes(url.hostname))throw Error('unsupported domain')
  if(url.hostname.includes('amazon.co.jp')&&!url.searchParams.get('tag'))throw Error('Amazon associate tag missing')
  return url.href
 }catch{
  console.warn('Affiliate URL not used due to invalid domain or parameter for '+id)
  return null
 }
}
const cards=products.map(p=>{
 const affiliate=getAffiliateUrl(p.id)
 const href=affiliate??'https://search.rakuten.co.jp/search/mall/'+encodeURIComponent(p.query)+'/'
 const label=affiliate?'PR：ショップで候補を見る':'楽天市場で候補を検索（広告リンクではありません）'
 return '<section class="gear"><h2>'+escape(p.title)+'</h2><p>'+escape(p.body)+'</p><a href="'+escape(href)+'" data-gear="'+p.id+'" target="_blank" rel="'+(affiliate?'sponsored nofollow noopener noreferrer':'noopener noreferrer')+'">'+escape(label)+'</a></section>'
}).join('')
const configured=products.filter(p=>getAffiliateUrl(p.id)).length
const title='自宅でのカラオケ・ボイトレ機材の選び方｜無料ガイド｜キミキー'
const desc='歌の練習に使えるマイク・ヘッドホン・ポップガード・スタンドの用途と選び方。音域測定とあわせて練習環境を整えたい方へ。'
const url=SITE+'/karaoke-gear-guide/'
const html='<!doctype html><html lang="ja"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escape(title)+'</title><meta name="description" content="'+escape(desc)+'"><meta name="robots" content="index,follow"><link rel="canonical" href="'+url+'"><meta property="og:title" content="'+escape(title)+'"><style>*{box-sizing:border-box}body{margin:0;background:#f4f7fc;color:#1f304b;font-family:system-ui,sans-serif;line-height:1.85}main{max-width:900px;margin:24px auto;padding:0 14px 60px}.panel{background:white;padding:clamp(18px,4vw,32px);border-radius:18px}h1{font-size:clamp(24px,4.3vw,35px);line-height:1.45}h2{font-size:19px}.gear{padding:18px;margin:13px 0;border:1px solid #dce6f2;border-radius:13px}.gear p{color:#546881}.gear a{display:inline-block;padding:11px 13px;background:#edf4ff;color:#23568d;border-radius:10px;font-weight:700;text-decoration:none}.notice{font-size:13px;border-radius:10px;background:#fff8e6;padding:13px}.nav{display:flex;flex-wrap:wrap;gap:12px;margin-top:20px}a{color:#23568d}</style><script async src="https://www.googletagmanager.com/gtag/js?id=G-1B35Z51M10"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag("js",new Date());gtag("config","G-1B35Z51M10");</script></head><body><main><article class="panel"><p><a href="/">🎤 キミキー</a> › 練習環境</p><h1>カラオケ・ボイトレ機材の選び方</h1><p>自分の声を確かめながら歌の練習を続けたい方向けの、基本的な機材の選び方です。商品レビューや購入実績を装わず、使い道と確認ポイントだけを紹介します。</p><p class="notice">'+(configured?'【PR】このページには一部アフィリエイトリンクがあります。リンクから購入されると運営者に報酬が発生する場合があります。':'現在このページにはアフィリエイト提携リンクを掲載していません。商品検索へのリンクがあります。')+' 音域測定は無料で利用できます。</p>'+cards+'<h2>選び方で失敗しないために</h2><p>マイクやイヤホンの購入は音域を広げることを保証しません。まずは手元のスマホで音域測定を試し、必要になった機材だけ比較するのがおすすめです。録音時の音量には注意してください。</p><div class="nav"><a href="/">無料で声の高さを測る</a><a href="/vocal-range-check/">音域測定の方法</a><a href="/artist-karaoke-guides/">歌いやすい曲を探す</a></div></article></main><script>document.querySelectorAll("a[data-gear]").forEach(a=>a.addEventListener("click",()=>{if(typeof window.gtag==="function")window.gtag("event","gear_outbound_click",{gear_category:a.dataset.gear,affiliate_link:a.rel.includes("sponsored")?"yes":"no"})}))</script></body></html>'
const dir=path.join(pub,'karaoke-gear-guide')
fs.mkdirSync(dir,{recursive:true})
fs.writeFileSync(path.join(dir,'index.html'),html,'utf8')
const txt=process.env.KIMIKEY_ADSENSE_PUBLISHER_ID?.trim()??''
if(/^pub-\d{10,}$/.test(txt)){
 fs.writeFileSync(path.join(pub,'ads.txt'),'google.com, '+txt+', DIRECT, f08c47fec0942fa0\n','utf8')
} else if(txt){
 console.warn('AdSense ads.txt not generated: invalid publisher format')
}
const map=path.join(pub,'sitemap.xml')
let xml=fs.readFileSync(map,'utf8')
if(!xml.includes('<loc>'+url+'</loc>'))xml=xml.replace('</urlset>','<url><loc>'+url+'</loc><changefreq>monthly</changefreq></url>\n</urlset>')
fs.writeFileSync(map,xml,'utf8')
console.log('Karaoke gear guide published: '+products.length+' categories; affiliate slots configured '+configured+'/4')
