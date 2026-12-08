// Track only known navigation categories; no search words, pitch values, or song identities.
document.addEventListener('click',event=>{
 const anchor=event.target.closest('a[data-intent-cta]')
 if(!anchor)return
 const group=anchor.closest('[data-intent-group]')?.dataset.intentGroup
 const kind=anchor.dataset.intentCta
 const permittedGroups=new Set(['birthday','kizuna','range_table','narrow_range','high_note'])
 const permittedActions=new Set(['key_check','range_measure','song_detail','frequency','artist_comparison','song_list'])
 if(!permittedGroups.has(group)||!permittedActions.has(kind))return
 if(typeof window.gtag==='function')window.gtag('event','seo_intent_cta_click',{intent_group:group,action_type:kind})
})
