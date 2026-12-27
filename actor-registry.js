import {pilotActors} from './actor-data.js?v=0.5.39';
import {actorDirectory,actorCatalogMembers} from './actor-index.js?v=0.5.100';
export const actors=[...pilotActors,...actorDirectory.filter(a=>!pilotActors.some(p=>p.id===a.id))];
const byId=new Map(actors.map(a=>[a.id,a]));
const loaded=new Map(pilotActors.map(a=>[a.id,a]));
const pending=new Map();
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
 if(!/^(?:[0-9]{1,20}|kofic-[0-9]{1,20})$/.test(id))return null;
 const promise=import('./actor-profiles/'+id+'.js?v='+encodeURIComponent(entry.profileVersion||'1')).then(m=>{
  const data=m.default;
  if(data?.id!==id||!Array.isArray(data.credits))throw Error('Профиль не подтверждён');
  loaded.set(id,data);return data;
 }).finally(()=>pending.delete(id));
 pending.set(id,promise);return promise;
}
export function parseActorRoute(hash){
 const m=/^actor\/([0-9]{1,20}|kofic-[0-9]{1,20})(?:\?from=([0-9]{1,20}))?$/.exec(hash);
 return m?{view:'actor',id:m[1],from:m[2]||null}:null;
}
export function actorRoute(id,from){
 if(!isActorId(id))return null;
 return 'actor/'+id+((from&&from!=='61812'&&/^[0-9]{1,20}$/.test(from))?'?from='+from:'');
}
