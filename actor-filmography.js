// Canonical actor credits and one-click wish helpers, independent of UI/account state.
import {actorWorkAliases} from './actor-index.js?v=0.5.67';
export const actorRoleLabels=Object.freeze({
 lead:'Главная роль',main:'В основном составе',support:'Второстепенная роль',unknown:'Роль не уточнена',guest:'Эпизодическая роль'
});
const rank={lead:0,main:1,support:2,unknown:3,guest:4};
const normal=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}]+/gu,'');
const yearOf=f=>Number(f.year)||null;
function koficSourceId(source){try{const u=new URL(source);return ['www.koreanfilm.or.kr','koreanfilm.or.kr'].includes(u.hostname)&&u.pathname==='/eng/films/index/filmsView.jsp'?u.searchParams.get('movieCd'):null}catch{return null}}
export function actorCreditInCatalog(c,films){
 if(!c||!Array.isArray(films)||!/^\d+$/.test(c.id))return null;
 const kindMatches=f=>c.kind==='movie'?f.type==='Фильм':f.type!=='Фильм'&&f.type!=='Шоу';
 // Verified provider identity is stronger than a title; never equate TVmaze
 // season IDs or an unrelated numeric film ID with a show ID.
 const official=films.filter(f=>kindMatches(f)&&((actorWorkAliases[f.id]?.source===f.source&&actorWorkAliases[f.id]?.kind===c.kind&&actorWorkAliases[f.id]?.key===c.key)||(c.provider==='tvmaze'&&new RegExp('^https://(?:www\\.)?tvmaze\\.com/shows/'+c.id+'(?:/|$)').test(f.source||''))||(c.provider==='kofic'&&koficSourceId(f.source)===c.id)));
 if(official.length===1)return official[0];
 if(official.length>1)return null;
 if(!yearOf(c))return null;
 const matches=films.filter(f=>kindMatches(f)&&yearOf(f)===yearOf(c)&&f.country===(c.country||'Южная Корея')&&[f.title,f.original].some(n=>normal(n)===normal(c.title)));
 return matches.length===1?matches[0]:null;
}
export function sortActorCredits(credits,sort='significance'){
 const rating=c=>Number.isFinite(c.rating)?c.rating:-1;
 const year=c=>Number(c.year)||0;
 const significance=(a,b)=>(rank[a.roleKind]??3)-(rank[b.roleKind]??3);
 const byRating=(a,b)=>rating(b)-rating(a);
 const byYear=(a,b)=>year(b)-year(a);
 return [...credits].sort((a,b)=>(sort==='rating'?byRating(a,b)||significance(a,b)||byYear(a,b):sort==='newest'?byYear(a,b)||significance(a,b)||byRating(a,b):significance(a,b)||byRating(a,b)||byYear(a,b))||a.title.localeCompare(b.title,'ru'));
}
export function actorWishKey(text){
 if(typeof text!=='string'||!text.startsWith('Из фильмографии: '))return null;
 const lines=text.split('\n'),line=lines.find(s=>s.startsWith('Источник: '));if(!line)return null;
 try{
  const u=new URL(line.slice(10).trim());
  if(u.protocol!=='https:'||u.username||u.password)return null;
  let m;if(['www.tvmaze.com','tvmaze.com'].includes(u.hostname)&&(m=/^\/shows\/(\d+)(?:\/[^/]+)?\/?$/.exec(u.pathname)))return 'tvmaze:'+m[1];
  if(['www.koreanfilm.or.kr','koreanfilm.or.kr'].includes(u.hostname)&&u.pathname==='/eng/films/index/filmsView.jsp'&&(m=/^\d+$/.exec(u.searchParams.get('movieCd')||'')))return 'kofic:'+m[0];
 }catch{}
 return null;
}
export function actorWishText(credit,actorName=''){
 const kind=credit.kind==='movie'?'фильм':'сериал';
 const country=credit.country||'Южная Корея';
 const t='Из фильмографии: '+credit.title+(credit.year?' ('+credit.year+')':'')+' — '+country+', '+kind+'.'+(actorName?' Актёр: '+actorName+'.':'')+'\nИсточник: '+credit.url;
 return actorWishKey(t)===credit.key?t:null;
}
export const pendingActorWish=(wishes,key)=>!!key&&(wishes||[]).some(w=>w.category!=='feedback'&&w.state==='pending'&&actorWishKey(w.text)===key);
