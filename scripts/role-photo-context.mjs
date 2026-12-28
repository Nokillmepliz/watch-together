// Keep character stills tied to an exact canonical work and confirmed actor ID.
const https=value=>{try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}};
const norm=value=>String(value??'').trim().toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ');
const identity=(row,id)=>row?.tvmazeId===id||row?.actorId===id||row?.actorId==='tvmaze:'+id;
const usable=(row,portrait)=>{const photo=https(row?.rolePhoto);return photo&&photo!==https(portrait)?photo:''};
// Reviewed exact aliases in this work only. Never infer identity from spelling.
const checkedAliases=Object.freeze({'9437109':Object.freeze({'Шин Ха Гюн':'84333','Ким Со Хён':'84716'})});
export const coveredReviewedAlias=(filmId,name,rows)=>{const id=checkedAliases[filmId]?.[name];return !!id&&rows.some(r=>r.actorId===id)};
export function resolveRolePhoto({actorId,workKey,role,portrait,raw,prior,sharedCasts,workSource}){
 if(!actorId||!workKey||!norm(role))return null;
 const result=(row,source)=>{const rolePhoto=usable(row,portrait);if(!rolePhoto||!https(source))return null;return {rolePhoto,...(row.rolePhotoSourceLabel?{rolePhotoSourceLabel:row.rolePhotoSourceLabel}:{}),source:https(source)};};
 const explicit=result(raw,raw?.characterUrl||workSource);if(explicit)return explicit;
 // A previously reviewed member's picture takes precedence over a different candidate.
 if(prior?.actorId===actorId&&norm(prior.role)===norm(role)){const existing=result(prior,prior.source);if(existing)return existing;}
 const matches=(sharedCasts?.[workKey]?.cast??[]).filter(r=>identity(r,actorId)&&norm(r.role)===norm(role)&&usable(r,portrait)&&r.rolePhotoSourceLabel&&https(r.source));
 if(matches.length!==1)return null;
 return result(matches[0],matches[0].source);
}
