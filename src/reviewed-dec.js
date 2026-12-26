import {noteMidi} from './range-registers.js'
// Only exact title, artist and register matches reviewed on 2026-12-27.
export const reviewed = [
 [
  "HUNTR/X",
  "Golden",
  "mid1D",
  "hihiA",
  "hiE",
  "post-16977"
 ],
 [
  "とた",
  "紡ぐ",
  "mid2A",
  "hiB",
  "hiD#",
  "post-13637"
 ],
 [
  "GEMN",
  "ファタール",
  "lowF",
  "hiA#",
  "hiC",
  "post-13593"
 ],
 [
  "あいみょん",
  "あした世界が終わるとしても",
  "mid1D",
  "hiC",
  "hiE",
  "16297329"
 ]
].map(([artist,title,lowLabel,chestHighLabel,falsettoHighLabel,page])=>({
 artist,title,lowLabel,chestLowLabel:lowLabel,chestHighLabel,falsettoHighLabel,
 highLabel:noteMidi(chestHighLabel)>noteMidi(falsettoHighLabel)?chestHighLabel:falsettoHighLabel,
 rangeVerified:true,rangeMethod:'individual-public-fact-reviewed',
 rangeSource:'https://vocal-range.com/archives/'+page+'.html',reviewDate:'2026-12-27'
}))
// Overall bounds and register-specific observations are kept separate.
const beaverSource='https://w.atwiki.jp/saikouon_dokoda/pages/1057.html'
const individual=[
  ["中島美嘉","僕が死のうと思ったのは","mid1F","hiC#","https://w.atwiki.jp/saikouon_dokoda/pages/254.html","https://keytube.net/song/detail/31653"],
  ["中島美嘉","初恋","mid1E","hiE","https://w.atwiki.jp/saikouon_dokoda/pages/254.html",null,"hiD","hiE"],
  ["いきものがかり","ハルウタ","mid2A","hiD#","https://www.music-key.com/ikimonogakari/","https://keytube.net/song/detail/30149","hiD","hiD#"],
  ["宇多田ヒカル","Passion","mid2B","hiF#","https://keytube.net/song/detail/1102","https://utakey.jp/songs/6445/",null,null,false],
  ["ZARD","君に逢いたくなったら…","mid1F#","hiD","https://w.atwiki.jp/saikouon_dokoda/pages/369.html","https://www.music-key.com/zard/index2.html"],
  ["ZARD","グロリアスマインド","mid1G#","hiC","https://w.atwiki.jp/saikouon_dokoda/pages/369.html"],
  ["B'z","ゆるぎないものひとつ","mid1F#","hiC#","https://www.music-key.com/bz/","https://karaoke-suki888.com/yuruginai-bz-range/"],
  ["Aimer","春はゆく","mid1G#","hiC#","https://aruku002.hatenablog.com/entry/2020/03/27/145008","https://keytube.net/song/detail/21532"],
  ["aiko","あかときリロード","mid1F#","hiD","https://vocal-range.com/archives/post-9344.html",null,"hiC#","hiD"],
  ["コレサワ","元彼女のみなさまへ","mid1G#","hiC#","https://vocal-range.com/archives/post-14156.html","https://keytube.net/song/detail/115411",null,"hiC#"],
  ["YOASOBI","舞台に立って","mid1F#","hiF","https://keytube.net/song/detail/114565","https://w.atwiki.jp/kk0201kk0714/pages/3578.html","hiF",null,false],
  ...[
    ["さよなら絶望","mid2A","hiA"],
    ["切望","lowG#","mid2G#"],
    ["証明","mid1F#","mid2G#"],
    ["深呼吸","mid1D#","mid2G#"],
    ["正攻法","mid1F","mid2G"],
    ["閃光","mid1F#","mid2G#"],
    ["東京流星群","mid1F#","mid2G#"],
    ["自慢になりたい","mid1D","mid2G#"],
    ["素晴らしい世界","mid1E","hiA"],
    ["全部","mid1C#","mid2F#"],
    ["奪還","mid1G#","mid2G#"],
    ["涙の正体","mid1C#","mid2G#"],
    ["虹","mid1A","hiA"],
    ["日常サイクル","mid2A","hiA"],
  ].map(row=>['SUPER BEAVER',...row,beaverSource])
]
export const winterChecks=individual.map(([artist,title,lowLabel,highLabel,rangeSource,second,chest=highLabel,fal,knownLow=true])=>({
 artist,title,lowLabel,highLabel,rangeSource,rangeMethod:'individual-public-fact-reviewed',
 rangeVerified:true,reviewDate:'2026-12-27',
 ...(knownLow?{chestLowLabel:lowLabel}:{}),...(chest?{chestHighLabel:chest}:{}),
 ...(fal?{falsettoHighLabel:fal}:{}),...(second?{rangeCorroboration:second}:{})
}))
reviewed.push(...winterChecks)
export function reviewedMatch(s){
 return reviewed.some(row=>Object.keys(row).every(k=>s[k]===row[k]))
}
