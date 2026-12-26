// Exact public catalog stills and four pilot actor images only; no private/auth/page URLs.
import {catalog} from '../catalog.js';
import {pilotActors} from '../actor-data.js';
import {actorDirectory,actorCatalogMembers} from '../actor-index.js';
const expandedActors=await Promise.all(actorDirectory.map(a=>import('../actor-profiles/'+a.id+'.js').then(m=>m.default)));
import {actorCreditInCatalog} from '../actor-filmography.js';
import {actorCreditCasts} from '../actor-credit-casts.js';
import {exactCreditKey} from '../actor-favorites.js';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
// Actual public CDN samples returned ACAO * and >= 7-day max-age on 26 Dec 2026.
const eligible=new Set(['image.tmdb.org','static.tvmaze.com','images.plex.tv','0.soompi.io','1.vikiplatform.com','dnm.nflximg.net','talkimg.imbc.com','is1-ssl.mzstatic.com','occ-0-3428-41.1.nflxso.net','disney.images.edge.bamgrid.com']);
const local={},remote=new Set();
for(const film of catalog)for(const still of film.stills||[])for(const record of [still,...(still.fallbacks||[])])for(const field of ['url','full','large','uhd','fallback']){
 const url=record[field];if(typeof url!=='string')continue;
 if(/^\.\/assets\/\d+-still-\d+(?:-full|-large|-uhd)?\.webp$/.test(url)){
  const name=url.slice('./assets/'.length);
  local[name]=createHash('sha256').update(readFileSync(new URL('../assets/'+name,import.meta.url))).digest('hex').slice(0,16);
 }else if(url.startsWith('https://')){
  const parsed=new URL(url);
  if(!parsed.username&&!parsed.password&&eligible.has(parsed.host))remote.add(parsed.href);
 }
}
// Actor photos and posters use the same bounded remote cache. Only the two
// confirmed public image CDN path families are included; preview archives and
// every other host remain normal browser image requests, without prefetching.
function addActorImage(value){
 if(typeof value!=='string')return;
 try{
  const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash)return;
  const tmdb=u.host==='image.tmdb.org'&&/^\/t\/p\/(?:original|w\d+)\/[^/]+\.(?:jpg|jpeg|png|webp)$/i.test(u.pathname);
  const tvmaze=u.host==='static.tvmaze.com'&&/^\/uploads\/images\/(?:medium_portrait|original_untouched)\/\d+\/\d+\.(?:jpg|jpeg|png|webp)$/i.test(u.pathname);
  if(tmdb||tvmaze)remote.add(u.href)
 }catch{}
}
for(const rows of Object.values(actorCatalogMembers))for(const person of rows)addActorImage(person.rolePhoto);
for(const actor of [...pilotActors,...expandedActors]){
 addActorImage(actor.portrait);addActorImage(actor.rolePhoto);
 for(const credit of actor.credits){
  const own=actorCreditInCatalog(credit,catalog),entry=actor.creditCasts?.[exactCreditKey(credit)]||actorCreditCasts[exactCreditKey(credit)];
  if(own){addActorImage(own.poster);addActorImage(own.posterFallback);continue}
  addActorImage(entry?.posterUrl||credit.poster);
  addActorImage(credit.poster);addActorImage(credit.posterOriginal);
  addActorImage(entry?.posterAudit?.original);
  for(const record of entry?.posterAlternatives||[])addActorImage(record?.url)
 }
}
writeFileSync(new URL('../still-cache-manifest.js',import.meta.url),'// Generated from public catalog by scripts/refresh-still-manifest.js.\nself.WT_STILL_MANIFEST='+JSON.stringify({local:Object.fromEntries(Object.entries(local).sort()),remote:[...remote].sort()})+';\n');
