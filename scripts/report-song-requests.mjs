import fs from 'node:fs'
import path from 'node:path'
// Summarize voluntary GitHub issues. Do not read bodies, addresses, names, recordings or emails.
const repo='natsu720411/kimikey-app'
const out=path.join(process.cwd(),'reports','song-requests.md')
async function main(){
  const token=process.env.GITHUB_TOKEN
  const headers={'Accept':'application/vnd.github+json','User-Agent':'kimikey-weekly-issue-summary'}
  if(token)headers.Authorization='Bearer '+token
  const response=await fetch('https://api.github.com/repos/'+repo+'/issues?state=all&per_page=100',{headers})
  if(!response.ok)throw Error('GitHub issue summary HTTP '+response.status)
  const issues=await response.json()
  const grouped=new Map()
  for(const issue of issues){
    if(issue.pull_request||!issue.title?.startsWith('[音域リクエスト]'))continue
    const original=issue.title.replace(/^\[音域リクエスト\]\s*/,'').slice(0,160).trim()
    if(!original)continue
    const key=original.normalize('NFKC').toLocaleLowerCase('ja')
    const item=grouped.get(key)||{label:original,count:0,open:0}
    item.count++
    if(issue.state==='open')item.open++
    grouped.set(key,item)
  }
  const list=[...grouped.values()].sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label,'ja'))
  const rows=['# キミキー・音域リクエストの候補一覧','',
   'GitHubの公開Issueの件名だけを集計しています。直近100件までの取得で、リクエスト総数や利用者数を保証しません。',
   '音域は出典確認後にのみ登録します。','',
   '| 曲名・アーティスト | リクエスト件数 | 未完了Issue数 |',
   '|---|---:|---:|',
   ...list.slice(0,30).map(item=>'| '+item.label.replaceAll('|','/').replace(/[\r\n]/g,' ')+' | '+item.count+' | '+item.open+' |')]
  if(!list.length)rows.push('| まだリクエストがありません | 0 | 0 |')
  fs.mkdirSync(path.dirname(out),{recursive:true})
  fs.writeFileSync(out,rows.join('\n')+'\n')
  console.log('Song-range requests summary: '+list.length+' unique requests')
}
main().catch(error=>{
  console.error('Song request summary skipped: '+error.message)
  process.exitCode=1
})
