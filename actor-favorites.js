// The verified actor directory. Guest preferences are intentionally
// outside the shared state and are never uploaded/imported on Google sign-in.
import {actorDirectory,actorWorkAliases} from './actor-index.js?v=0.5.103';
export const PILOT_FAVORITE_IDS=Object.freeze(['81987','107469','113858','84623']);
const allIds=Object.freeze([...new Set([...PILOT_FAVORITE_IDS,...actorDirectory.map(a=>a.id)])]);
const allowedIds=new Set(allIds);
export const GUEST_FAVORITES_KEY='watch-together-guest-actor-favorites-v1';
export const isPilotFavoriteId=id=>typeof id==='string'&&allowedIds.has(id);
export function normalizeFavoriteIds(ids){
 return Array.isArray(ids)?allIds.filter(id=>ids.includes(id)):[];
}
export function readGuestFavorites(storage){
 try{return normalizeFavoriteIds(JSON.parse(storage?.getItem(GUEST_FAVORITES_KEY)))}catch{return []}
}
export function writeGuestFavorites(storage,ids){
 try{storage.setItem(GUEST_FAVORITES_KEY,JSON.stringify(normalizeFavoriteIds(ids)));return true}catch{return false}
}
export function setFavoriteId(ids,id,favorite){
 if(!isPilotFavoriteId(id)||typeof favorite!=='boolean')return normalizeFavoriteIds(ids);
 const next=new Set(normalizeFavoriteIds(ids));if(favorite)next.add(id);else next.delete(id);
 return normalizeFavoriteIds([...next]);
}
export function cleanFavoriteAction(body){
 if(body?.type!=='actor-favorite'||!isPilotFavoriteId(body.actorId)||typeof body.favorite!=='boolean')return null;
 return {type:'actor-favorite',actorId:body.actorId,favorite:body.favorite};
}
// A title or a numeric catalog ID alone never establishes identity.
// The exact provider record URL, kind and key must all agree.
export function favoriteWorkKey(source,kind){
 try{
  const u=new URL(source);if(u.protocol!=='https:'||u.username||u.password)return null;
  let m;if(kind==='series'&&['tvmaze.com','www.tvmaze.com'].includes(u.hostname)&&
   (m=/^\/shows\/(\d{1,20})(?:\/[^/]+)?\/?$/.exec(u.pathname)))return 'tvmaze:'+m[1];
  if(kind==='movie'&&['koreanfilm.or.kr','www.koreanfilm.or.kr'].includes(u.hostname)&&
   u.pathname==='/eng/films/index/filmsView.jsp'&&/^\d{1,20}$/.test(u.searchParams.get('movieCd')||''))return 'kofic:'+u.searchParams.get('movieCd');
  if(kind==='movie'&&['kobis.or.kr','www.kobis.or.kr'].includes(u.hostname)&&
   u.pathname==='/kobis/business/mast/mvie/searchMovieDtl.do'&&/^\d{1,20}$/.test(u.searchParams.get('code')||''))return 'kofic:'+u.searchParams.get('code');
  // Filmmakers retains the exact KOBIS work record; explicitly verified alias only.
  if(kind==='movie'&&u.hostname==='www.filmmakers.co.kr'&&u.pathname==='/movie/20208004'&&!u.search&&!u.hash)return 'kofic:20208004';
  if(kind==='movie'&&u.hostname==='www.filmmakers.co.kr'&&u.pathname==='/movies/en/20214686'&&!u.search&&!u.hash)return 'kofic:20214686';
  if(kind==='movie'&&u.hostname==='www.filmmakers.co.kr'&&u.pathname==='/movies/en/19970055'&&!u.search&&!u.hash)return 'kofic:19970055';
  if(kind==='movie'&&u.hostname==='www.filmmakers.co.kr'&&u.pathname==='/movie/19960008'&&!u.search&&!u.hash)return 'kofic:19960008';
  if(kind==='movie'&&u.hostname==='www.filmmakers.co.kr'&&u.pathname==='/movie/20251543'&&!u.search&&!u.hash)return 'kofic:20251543';
  if(kind==='movie'&&u.hostname==='www.filmmakers.co.kr'&&u.pathname==='/movies/en/20090318'&&!u.search&&!u.hash)return 'kofic:20090318';
  if(kind==='movie'&&u.hostname==='www.filmmakers.co.kr'&&u.pathname==='/movie/20256161'&&!u.search&&!u.hash)return 'kofic:20256161';
  if(kind==='movie'&&u.hostname==='www.filmmakers.co.kr'&&u.pathname==='/movies/dispKobisView'&&!u.hash&&['?movieCd=20020191','?movieCd=20162869'].includes(u.search))return 'kofic:'+u.searchParams.get('movieCd');
  if(kind==='movie'&&u.hostname==='www.filmmakers.co.kr'&&['/movie/20010040','/movie/20081003'].includes(u.pathname)&&!u.search&&!u.hash)return 'kofic:'+u.pathname.split('/').pop();
  if(kind==='movie'&&u.hostname==='www.filmmakers.co.kr'&&u.pathname==='/movie/20110193'&&!u.search&&!u.hash)return 'kofic:20110193';
  if(kind==='movie'&&u.hostname==='www.cineq.co.kr'&&u.pathname==='/Movie/Info'&&u.search==='?MovieCode=20227410'&&!u.hash)return 'kofic:20227410';
 }catch{}
 return null;
}
export function exactCreditKey(credit){
 const key=favoriteWorkKey(credit?.url,credit?.kind);
 return key&&key===credit.key&&key===credit.provider+':'+credit.id?key:null;
}
export function exactFilmKey(film){
 if(!film||!['Фильм','Дорама','Сериал'].includes(film.type))return null;
 const key=favoriteWorkKey(film.source,film.type==='Фильм'?'movie':'series');
 if(key)return key;
 const alias=actorWorkAliases[film.id];
 return alias?.source===film.source&&alias?.kind===(film.type==='Фильм'?'movie':'series')&&/^(tvmaze|kofic):[0-9]{1,20}$/.test(alias.key)?alias.key:null;
}
function favoriteActorsForKey(key,actors,ids){
 if(!key)return [];
 const keys=new Set(normalizeFavoriteIds(ids));
 return (actors||[]).filter(a=>keys.has(a.id)&&(Array.isArray(a.credits)&&a.credits.some(c=>exactCreditKey(c)===key)||Array.isArray(a.workKeys)&&a.workKeys.includes(key)));
}
// Exact work-level credit, not a claim that two anthology guest actors appeared together.
export const isAnthologyCredit=credit=>['tvmaze:28689','tvmaze:28708'].includes(exactCreditKey(credit));
export const favoriteActorsForCredit=(credit,actors,ids)=>favoriteActorsForKey(exactCreditKey(credit),actors,ids);
export const favoriteActorsForFilm=(film,actors,ids)=>favoriteActorsForKey(exactFilmKey(film),actors,ids);
// Only used for styling already confirmed members of THIS work; title/credit matching
// is never based on actor-name similarity.
const normalizeName=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}]+/gu,'');
export const favoriteActorForCastName=(name,confirmed)=>confirmed.find(a=>[a.name,a.original,a.korean].some(n=>normalizeName(n)&&normalizeName(n)===normalizeName(name)))||null;
