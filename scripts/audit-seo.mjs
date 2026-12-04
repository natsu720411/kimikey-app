import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
const publicDir=path.join(root,'public'),reports=path.join(root,'reports')
const SITE='https://kimikey-app.vercel.app'
const indexPages=[]
function collect(dir){
 for(const e of fs.readdirSync(dir,{withFileTypes:true})){
  if(e.name.startsWith('.'))continue
  const full=path.join(dir,e.name)
  if(e.isDirectory())collect(full)
  else if(e.isFile()&&e.name==='index.html')indexPages.push(full)
 }
}
collect(publicDir)
indexPages.push(path.join(root,'index.html'))
const priorities=['/','/songs/happy-birthday-41/','/songs/song-446/','/songs/song-158/','/artists/man-with-a-mission-milet-4o8282/','/guides/narrow-range-songs/','/vocal-range-table/','/popular/','/hia-frequency/','/song-range-index/','/artist-range-guide/','/latest-chart-songs/','/popular-song-ranges-28/']
const pageData=new Map(),metaWarnings=[],brokenLinks=[],titles=new Map()
const normalize=file=>file===path.join(root,'index.html')?'/':'/'+path.relative(publicDir,path.dirname(file)).split(path.sep).join('/')+'/'
const attr=(tag,name)=>tag.match(new RegExp('\\b'+name+'\\s*=\\s*["\\x27]([^"\\x27]*)["\\x27]','i'))?.[1]??''
function htmlRouteExists(pathname){
 let decoded
 try{decoded=decodeURIComponent(pathname)}catch{return false}
 if(decoded==='/')return fs.existsSync(path.join(root,'index.html'))
 const clean=decoded.replace(/^\/+/,'')
 if(clean.includes('..')||clean.includes('\\'))return false
 const resolved=path.resolve(publicDir,clean)
 if(!resolved.startsWith(publicDir+path.sep))return false
 return fs.existsSync(path.join(resolved,'index.html'))||fs.existsSync(resolved)||fs.existsSync(path.join(root,clean))
}
for(const file of indexPages){
 const route=normalize(file),html=fs.readFileSync(file,'utf8')
 const head=html.split(/<\/head\s*>/i)[0]
 const foundTitles=[...head.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)].map(m=>m[1].replace(/\s+/g,' ').trim())
 const tags=head.match(/<meta\b[^>]*>/gi)||[]
 const descriptions=tags.filter(t=>/\bname\s*=\s*["']description["']/i.test(t))
 const linkTags=head.match(/<link\b[^>]*>/gi)||[]
 const canonicals=linkTags.filter(t=>/\brel\s*=\s*["']canonical["']/i.test(t))
 const indexable=!tags.some(t=>/\bname\s*=\s*["']robots["']/i.test(t)&&/\bnoindex\b/i.test(attr(t,'content')))
 const canonical=attr(canonicals[0]||'','href')
 const data={titleCount:foundTitles.length,descriptionCount:descriptions.length,canonicalCount:canonicals.length,canonical,indexable}
 pageData.set(route,data)
 if(indexable&&(foundTitles.length!==1||descriptions.length!==1||canonicals.length!==1))metaWarnings.push({path:route,...data})
 if(indexable&&foundTitles[0]){
  const t=foundTitles[0].replace(/&amp;/g,'&').replace(/&#039;/g,"'").replace(/&quot;/g,'"')
  const hits=titles.get(t)||[]
  hits.push(route)
  titles.set(t,hits)
 }
 // Audit every static anchor on every generated HTML page, not just nine handpicked pages.
 const noScripts=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,'')
 for(const m of noScripts.matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>/gi)){
  const href=m[1]
  if(!href||href.startsWith('#')||/^(mailto:|tel:|javascript:|data:)/i.test(href))continue
  let url
  try{url=new URL(href,SITE+route)}catch{continue}
  if(url.origin!==SITE)continue
  if(!htmlRouteExists(url.pathname))brokenLinks.push({page:route,href:href.slice(0,220),destination:url.pathname})
 }
}
const errors=[]
for(const route of priorities){
 const meta=pageData.get(route)
 if(!meta){errors.push('Missing priority page: '+route);continue}
 if(meta.titleCount!==1||meta.descriptionCount!==1||meta.canonicalCount!==1)errors.push('Invalid metadata on priority page: '+route)
 if(meta.canonical!==SITE+route)errors.push('Wrong priority canonical for '+route+': '+meta.canonical)
}
const sitemap=fs.readFileSync(path.join(publicDir,'sitemap.xml'),'utf8')
const inSitemap=new Set([...sitemap.matchAll(/<loc>([\s\S]*?)<\/loc>/gi)].map(m=>m[1].trim()))
for(const route of priorities)if(!inSitemap.has(SITE+route))errors.push('Priority page missing from sitemap: '+route)
const missingInSitemap=[]
for(const [route,meta] of pageData)if(meta.indexable&&meta.canonical===SITE+route&&!inSitemap.has(SITE+route))missingInSitemap.push(route)
const nonexistentSitemap=[]
for(const url of inSitemap){
 try{const parsed=new URL(url);if(parsed.origin===SITE&&!htmlRouteExists(parsed.pathname))nonexistentSitemap.push(url)}catch{nonexistentSitemap.push(url)}
}
const duplicates=[...titles.entries()].filter(([title,pages])=>pages.length>1).map(([title,pages])=>({title,pages:pages.slice(0,15),count:pages.length})).sort((a,b)=>b.count-a.count)
const uniqueBroken=[...new Map(brokenLinks.map(l=>[l.page+'\0'+l.destination,l])).values()]
for(const l of uniqueBroken.filter(x=>priorities.includes(x.page)))errors.push('Broken priority internal link: '+JSON.stringify(l))
for(const url of nonexistentSitemap.slice(0,5))errors.push('Sitemap URL has no generated page: '+url)
fs.mkdirSync(reports,{recursive:true})
const report={
 inspectedAt:new Date().toISOString(),inspectedPages:indexPages.length,indexablePages:[...pageData.values()].filter(p=>p.indexable).length,
 indexedMetaWarnings:metaWarnings.length,metaWarningSamples:metaWarnings.slice(0,30),
 priorityChecked:priorities.length,brokenPriorityLinks:uniqueBroken.filter(l=>priorities.includes(l.page)).length,
 inspectedInternalLinks:brokenLinks.length===0?'all static anchors':'all static anchors',
 brokenInternalLinks:uniqueBroken.length,brokenInternalLinkSamples:uniqueBroken.slice(0,40),
 duplicatePageTitleGroups:duplicates.length,duplicatePageTitleSamples:duplicates.slice(0,20),
 missingIndexableSitemapPages:missingInSitemap.length,missingIndexableSitemapSamples:missingInSitemap.slice(0,30),
 nonexistentSitemapUrls:nonexistentSitemap.length,nonexistentSitemapSamples:nonexistentSitemap.slice(0,20),
 errors
}
fs.writeFileSync(path.join(reports,'seo-audit.json'),JSON.stringify(report,null,2)+'\n')
console.log('SEO full audit: '+indexPages.length+' pages; '+uniqueBroken.length+' broken internal destinations; '+duplicates.length+' duplicate titles; '+missingInSitemap.length+' missing sitemap pages; '+nonexistentSitemap.length+' stale sitemap URLs; '+errors.length+' critical')
if(errors.length)throw Error('SEO audit failed: '+errors.slice(0,10).join('; '))
