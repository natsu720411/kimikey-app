export function validateReview(row,result,catalog,existing){
 const fail=m=>{throw Error(m)};
 if(!row||!result||!catalog)fail('missing review input');
 const id=row.artist+'\0'+row.title;
 if(!catalog.has(id)||existing.has(id))fail('not an unverified exact catalog match');
 if(row.approved!==true||row.reviewedOriginal!==true||row.reviewedEndpoints!==true||row.reviewedArtifacts!==true||row.rightsConfirmed!==true||row.publicEvidenceApproved!==true||row.originalKey!==true||row.fullSong!==true||row.isolatedVocal!==true)fail('explicit review and permissions required');
 if(typeof row.sourceId!=='string'||!row.sourceId.trim()||typeof row.rightsBasis!=='string'||!row.rightsBasis.trim()||typeof row.publicSource!=='string'||!row.publicSource.trim()||row.publicSource.length>300||typeof row.publicRights!=='string'||!row.publicRights.trim()||row.publicRights.length>300)fail('source and rights information required');
 if(!/^[a-f0-9]{64}$/.test(row.audioSha256||'')||row.audioSha256!==result.audioSha256)fail('audio hash mismatch');
 if(result.status!=='needs-review'||result.rangeVerified!==false||!result.lowEvidence||!result.highEvidence||!Number.isInteger(result.minMidi)||!Number.isInteger(result.maxMidi)||result.minMidi<33||result.maxMidi>92||result.minMidi>result.maxMidi)fail('invalid analysis result');
 if(row.expectedLow!==result.lowLabel||row.expectedHigh!==result.highLabel)fail('reviewed endpoints differ from recomputed results');
 if(!Number.isFinite(result.durationSeconds)||result.durationSeconds<=0||!Number.isFinite(result.stableFraction)||result.stableFraction<0||result.stableFraction>1)fail('invalid coverage');
 for(const [e,m] of [[result.lowEvidence,result.minMidi],[result.highEvidence,result.maxMidi]])if(e.midi!==m||!Number.isFinite(e.startSeconds)||!Number.isFinite(e.endSeconds)||e.startSeconds<0||e.endSeconds>result.durationSeconds+.01||e.startSeconds>=e.endSeconds||!Number.isFinite(e.confidence)||e.confidence<0||e.confidence>1)fail('invalid evidence');
 if((result.qualityFlags||[]).length&&row.reviewedQualityFlags!==true)fail('quality flags need review');
 if(result.algorithm==='kimikey-yin-nccf-v2'&&row.reviewedMethodAgreement!==true)fail('both methods must be reviewed');
 return {artist:row.artist,title:row.title,lowLabel:result.lowLabel,highLabel:result.highLabel,rangeVerified:true,rangeMethod:'independent-audio-reviewed',audioEvidence:{publicSource:row.publicSource.trim(),publicRights:row.publicRights.trim(),algorithm:result.algorithm,audioSha256:result.audioSha256,durationSeconds:result.durationSeconds,stableFraction:result.stableFraction,lowSeconds:result.lowEvidence.startSeconds,highSeconds:result.highEvidence.startSeconds,qualityFlags:result.qualityFlags||[],methodAgreement:result.methodAgreement||null,secondaryLow:result.secondary?.lowLabel??null,secondaryHigh:result.secondary?.highLabel??null}};
}
