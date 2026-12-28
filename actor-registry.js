import {pilotActors} from './actor-data.js?v=0.5.39';
import {actorDirectory,actorCatalogMembers} from './actor-index.js?v=0.5.126';
export const actors=[...pilotActors,...actorDirectory.filter(a=>!pilotActors.some(p=>p.id===a.id))];
const byId=new Map(actors.map(a=>[a.id,a]));
const loaded=new Map(pilotActors.map(a=>[a.id,a]));
const pending=new Map();
let overlayPromise;
function getCastOverlay(){return overlayPromise||=(import('./actor-cast-overlay-current.js?v=a967449e12e6').then(m=>m.default).catch(error=>{overlayPromise=undefined;throw error}));}
function withSharedCasts(data,overlay){if(!data.creditCasts)return data;return {...data,creditCasts:Object.fromEntries(Object.entries(data.creditCasts).map(([key,entry])=>[key,Object.hasOwn(overlay,key)?overlay[key]:entry]))};}
export const isActorId=id=>typeof id==='string'&&byId.has(id);
export const actorSummary=id=>byId.get(id);
export const actorById=id=>loaded.get(id);
export const verifiedActorIds=Object.freeze(actors.map(a=>a.id));
export {actorCatalogMembers};
export async function loadActor(id){
 if(!isActorId(id))return null;
 if(loaded.has(id))return loaded.get(id);
 if(pending.has(id))return pending.get(id);
 const entry=byId.get(id);
 if(!/^(?:[0-9]{1,20}|(?:kofic|cine21|wetv)-[0-9]{1,20}|asianwiki-[a-z0-9]+(?:-[a-z0-9]+){1,6})$/.test(id))return null;
 const promise=Promise.all([import('./actor-profiles/'+id+'.js?v='+encodeURIComponent(entry.baseProfileVersion||entry.profileVersion||'1')),getCastOverlay()]).then(([m,overlay])=>{
  const data=withSharedCasts(m.default,overlay);
  if(data?.id!==id||!Array.isArray(data.credits))throw Error('Профиль не подтверждён');
  loaded.set(id,data);return data;
 }).finally(()=>pending.delete(id));
 pending.set(id,promise);return promise;
}
export function parseActorRoute(hash){
 const m=/^actor\/([0-9]{1,20}|(?:kofic|cine21|wetv)-[0-9]{1,20}|asianwiki-[a-z0-9]+(?:-[a-z0-9]+){1,6})(?:\?from=([0-9]{1,20}))?$/.exec(hash);
 return m?{view:'actor',id:m[1],from:m[2]||null}:null;
}
export function actorRoute(id,from){
 if(!isActorId(id))return null;
 return 'actor/'+id+((from&&from!=='61812'&&/^[0-9]{1,20}$/.test(from))?'?from='+from:'');
}
