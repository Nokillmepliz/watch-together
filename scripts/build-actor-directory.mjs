// Reviewed input: normalized source-backed profile JSON, exact-work crosswalk.
// Usage: node scripts/build-actor-directory.mjs crosswalk.json reviewed-profiles-directory
import {readFileSync,readdirSync,mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {pilotActors} from '../actor-data.js';
import {exactCreditKey} from '../actor-favorites.js';
import {catalog} from '../catalog.js';
import sharedCasts from '../actor-cast-overlay-current.js';
import {resolveRolePhoto,coveredReviewedAlias} from './role-photo-context.mjs';
import {actorDirectory as existingDirectory,actorCatalogMembers as existingMembers,actorWorkAliases as existingAliases} from '../actor-index.js';
const [crosswalkPath,profilesPath]=process.argv.slice(2);
if(!crosswalkPath||!profilesPath)throw Error('Missing reviewed input');
const crosswalk=JSON.parse(readFileSync(crosswalkPath,'utf8'));
const validId=id=>typeof id==='string'&&/^(?:[0-9]{1,20}|(?:kofic|cine21|wetv)-[0-9]{1,20}|asianwiki-[a-z0-9]+(?:-[a-z0-9]+){1,6})$/.test(id);
const profiles=new Map(pilotActors.map(p=>[p.id,p]));
const directory=new Map(existingDirectory.map(a=>[a.id,a]));
for(const entry of existingDirectory){const p=(await import('../actor-profiles/'+entry.id+'.js')).default;profiles.set(entry.id,p);}
const profileFolder='actor-profiles';
mkdirSync(profileFolder,{recursive:true});
for(const file of readdirSync(profilesPath).filter(f=>f.endsWith('.json')).sort()){
 const p=JSON.parse(readFileSync(join(profilesPath,file),'utf8'));
 if(!p||!validId(p.id)||pilotActors.some(a=>a.id===p.id))continue;
 if(!p.name||!p.original||!Array.isArray(p.credits)||!p.credits.length)throw Error('Unusable profile '+file);
 const keys=p.credits.map(exactCreditKey);
 if(keys.some(k=>!k)||new Set(keys).size!==keys.length)throw Error('Noncanonical/duplicate work '+p.id);
 // A source-evidenced profile must be crosswalked or explicitly verified through
 // an alternative provider record, not matched by a standalone name.
 if(!crosswalk.people[p.id]&&!p.verifiedProviderIdentity)throw Error('No identity '+p.id);
 const prior=profiles.get(p.id);
 if(prior?.credits.some(c=>!keys.includes(exactCreditKey(c))))throw Error('Would lose existing credit '+p.id);
 const content=JSON.stringify(p);
 const profileVersion=createHash('sha256').update(content).digest('hex').slice(0,12);
 writeFileSync(join(profileFolder,p.id+'.js'),'// Verified public source metadata.\nexport default '+content+';\n');
 directory.set(p.id,{id:p.id,name:p.name,original:p.original,...(p.korean?{korean:p.korean}:{}),...(p.koficPersonId?{koficPersonId:p.koficPersonId}:{}),workKeys:keys,profileVersion});
 profiles.set(p.id,p);
}
// Reconciliation can update a previously published profile's shared cast without
// changing its work list. Refresh every content-derived module version as well.
for(const [id,entry] of directory){
 const p=profiles.get(id); if(!p)throw Error('Missing loaded profile '+id);
 const content=JSON.stringify(p);
 const profileVersion=createHash('sha256').update(content).digest('hex').slice(0,12);
 directory.set(id,{...entry,profileVersion});
}
const members={...existingMembers},aliases={...existingAliases};
for(const [id,work] of Object.entries(crosswalk.works)){
 const film=catalog.find(f=>f.id===id);
 if(!film||film.type==='Шоу'||!Array.isArray(work.members))continue;
 if(work.verifiedAlias===true&&work.catalogSource===film.source&&/^(tvmaze|kofic):[0-9]{1,20}$/.test(work.workKey))aliases[id]={source:film.source,key:work.workKey,kind:film.type==='Фильм'?'movie':'series'};
 const old=film.cast||[];
 const seen=new Set(),rows=[];
 for(const raw of work.members){
  if(typeof raw.name!=='string'||!raw.name.trim())continue;
  const a=profiles.get(raw.actorId),confirmed=a&&a.credits.some(c=>exactCreditKey(c)===work.workKey);
  if(confirmed&&seen.has(a.id))continue;
  const actorId=confirmed?a.id:null;
  if(actorId)seen.add(actorId);
  const role=raw.role||'';
  const previous=(existingMembers[id]??[]).find(r=>r.actorId===actorId);
  const photo=actorId?resolveRolePhoto({actorId,workKey:work.workKey,role,portrait:a.portrait,raw,prior:previous,sharedCasts,workSource:work.source}):null;
  rows.push(actorId?{name:a.name,actorId,role,rolePhoto:photo?.rolePhoto||'',...(photo?.rolePhotoSourceLabel?{rolePhotoSourceLabel:photo.rolePhotoSourceLabel}:{}),source:photo?.source||raw.characterUrl||work.source,...(photo?.source&&photo.source!==(raw.characterUrl||work.source)?{roleSource:raw.characterUrl||work.source}:{})}:{name:raw.name,actorId:null});
 }
 // Preserve every original display name if crosswalk omits it, never silently
 // replace a previously verified cast with only the newly resolved subset.
 const covered=new Set(work.members.map(x=>x.name));
 for(const name of old)if(!covered.has(name)&&!coveredReviewedAlias(id,name,rows))rows.push({name,actorId:null});
 if(!rows.some(x=>x.actorId))continue;
 members[id]=rows;
}
writeFileSync('actor-index.js','// Generated from reviewed source-backed profiles; no speculative name joins.\nexport const actorDirectory='+JSON.stringify([...directory.values()])+';\nexport const actorCatalogMembers='+JSON.stringify(members)+';\nexport const actorWorkAliases='+JSON.stringify(aliases)+';\n');
console.log(JSON.stringify({profiles:directory.size,linkedWorks:Object.keys(members).length,linkedCast:Object.values(members).flat().filter(x=>x.actorId).length,unlinkedCastInTheseWorks:Object.values(members).flat().filter(x=>!x.actorId).length}));
