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
export function reviewedMatch(s){
 return reviewed.some(row=>Object.keys(row).every(k=>s[k]===row[k]))
}
