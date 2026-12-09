export function searchUrl(artist,title){return 'https://www.youtube.com/results?search_query='+encodeURIComponent(artist+' '+title+' 公式 MV');}

export function classifyCandidate(song,item,approvedChannels=[]){
 const s=item?.snippet||{},id=item?.id?.videoId;
 if(typeof id!=='string'||!/^[A-Za-z0-9_-]{11}$/.test(id))return null;
 const norm=x=>String(x??'').normalize('NFKC').toLowerCase().replace(/\s+/g,'');
 const title=String(s.title||''),channel=String(s.channelTitle||'');
 const titleMatch=!!norm(song.title)&&norm(title).includes(norm(song.title));
 const artistMatch=!!norm(song.artist)&&(norm(title).includes(norm(song.artist))||norm(channel).includes(norm(song.artist)));
 const risky=/(cover|カバー|歌ってみた|live|ライブ|shorts|short ver|short version|teaser|トレーラー|preview|試聴|instrumental|off vocal|カラオケ|sped up|slowed|remix|メドレー|reaction|切り抜き)/i.test(title);
 const approved=typeof s.channelId==='string'&&approvedChannels.includes(s.channelId);
 return {videoId:id,watchUrl:'https://www.youtube.com/watch?v='+id,title,channel,channelId:s.channelId||'',titleMatch,artistMatch,versionWarning:risky,channelManuallyAllowlisted:approved,priority:!risky&&titleMatch&&artistMatch&&approved?'channel-match-review':!risky&&titleMatch&&artistMatch?'possible-match':'low-priority',officialConfirmed:false,originalConfirmed:false,rightsConfirmed:false};
}
