import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from '../catalog.js';
import {actorDirectory,actorCatalogMembers,actorWorkAliases} from '../actor-index.js';
import {actors,actorById,loadActor,isActorId,actorRoute,parseActorRoute} from '../actor-registry.js';
import {actorWishKey,actorWishText,actorCreditInCatalog} from '../actor-filmography.js';
import {exactFilmKey,exactCreditKey,normalizeFavoriteIds,favoriteActorsForCredit} from '../actor-favorites.js';
test('every deployed actor profile has one identity, validated exact work keys and wish links',async()=>{
 assert.equal(new Set(actors.map(a=>a.id)).size,actors.length);
 for(const entry of actorDirectory){
  assert.ok(isActorId(entry.id));const a=await loadActor(entry.id);assert.equal(a.id,entry.id);
  assert.deepEqual(a.credits.map(exactCreditKey),entry.workKeys);
  assert.equal(new Set(entry.workKeys).size,entry.workKeys.length);
  assert.ok(entry.workKeys.every(Boolean));
  assert.ok(a.credits.every(c=>actorWishKey(actorWishText(c,a.name))===c.key));
  assert.ok(a.credits.every(c=>a.creditDetails[c.key]&&a.creditCasts[c.key]));
  assert.equal(actorById(entry.id),a);
 }
 assert.equal(await loadActor('__proto__'),null);assert.equal(parseActorRoute('actor/../x'),null);
});
test('catalog actor links refer to ready source-verified memberships and stable route context',()=>{
 for(const [id,members] of Object.entries(actorCatalogMembers)){
  const f=catalog.find(f=>f.id===id);assert.ok(f&&f.type!=='Шоу');const key=exactFilmKey(f);
  assert.equal(new Set(members.filter(x=>x.actorId).map(x=>x.actorId)).size,members.filter(x=>x.actorId).length);
  for(const row of members.filter(x=>x.actorId)){
   const a=actors.find(a=>a.id===row.actorId);assert.ok(a);
   assert.ok(a.workKeys?.includes(key)||a.credits?.some(c=>exactCreditKey(c)===key));
   const route=parseActorRoute(actorRoute(a.id,id));assert.equal(route.id,a.id);assert.equal(route.from,id==='61812'?null:id)
  }
 }
 for(const [id,alias] of Object.entries(actorWorkAliases)){
  const f=catalog.find(f=>f.id===id);assert.equal(alias.source,f.source);assert.equal(exactFilmKey(f),alias.key);
  assert.equal(exactFilmKey({...f,source:'https://example.test/unrelated'}),null);
  const c={id:alias.key.split(':')[1],key:alias.key,provider:alias.key.split(':')[0],kind:alias.kind,title:f.original,year:f.year};
  assert.equal(actorCreditInCatalog(c,catalog)?.id,id);
 }
});
test('same canonical film can be shared by favorites from two distinct actor profiles',async()=>{
 const iu=await loadActor('81266'),park=await loadActor('84309');
 assert.ok(iu&&park);
 for(const key of ['kofic:20198482','kofic:20159647']){
  const c=iu.credits.find(x=>x.key===key);assert.ok(c);
  assert.deepEqual(new Set(favoriteActorsForCredit(c,actors,['81266','84309']).map(a=>a.id)),new Set(['81266','84309']));
 }
 assert.deepEqual(new Set(normalizeFavoriteIds(['81987','84309','84309','invalid'])),new Set(['81987','84309']));
 assert.equal(iu.credits.filter(x=>['kofic:20192664','tvmaze:41759'].includes(x.key)).length,1);
});

test('expanded profiles share one reconciled cast record for a work',async()=>{
 const by=new Map();
 for(const entry of actorDirectory){const a=await loadActor(entry.id);for(const [k,v] of Object.entries(a.creditCasts)){if(by.has(k))assert.deepEqual(v,by.get(k));else by.set(k,v)}}
 const kim=await loadActor('86018'),kwak=await loadActor('100652');
 assert.ok(kim.credits.some(c=>c.key==='tvmaze:3633'&&c.roleKind==='lead'));
 assert.equal(kwak.credits.find(c=>c.key==='tvmaze:52656').roleKind,'support');
});

test('new shared movie credits count both actors and preserve explicit source limits',async()=>{
 const jung=await loadActor('157250'),kim=await loadActor('124612'),hae=await loadActor('118542');
 const key='kofic:20227684',c=jung.credits.find(x=>x.key===key);
 assert.ok(c&&kim.credits.some(x=>x.key===key));
 assert.deepEqual(jung.creditCasts[key],kim.creditCasts[key]);
 assert.equal(jung.creditCasts[key].complete,false);
 assert.deepEqual(new Set(favoriteActorsForCredit(c,actors,['157250','124612']).map(x=>x.id)),new Set(['157250','124612']));
 assert.equal(kim.creditDetails['kofic:20227523'].roleKind,'lead');
 assert.equal(hae.creditDetails['kofic:20224597'].roleNameLabel,'Озвучивание');
});

test('shared movie and screen recording preserve identity and voice role',async()=>{
 const a=await loadActor('162669'),b=await loadActor('131041'),k='kofic:20203702';
 assert.deepEqual(a.creditCasts[k],b.creditCasts[k]);
 assert.equal(a.creditDetails['tvmaze:33280'].roleKind,'support');
 assert.ok(a.creditCasts['kofic:20235789'].scope.includes('мюзикл'));
 assert.equal(b.credits.find(c=>c.key==='kofic:20126407').country,'США');
 assert.ok(b.creditDetails['kofic:20126407'].roleNameLabel.includes('корейский'));
});

test('Oh Jung Se shared exact credits, voice and supporting roles, and corrected rare film illustration',async()=>{
 const oh=await loadActor('115254'),lee=await loadActor('131041'),key='kofic:20090927';
 assert.equal(oh.credits.length,94);
 assert.deepEqual(oh.creditCasts[key],lee.creditCasts[key]);
 assert.deepEqual(new Set(favoriteActorsForCredit(oh.credits.find(c=>c.key===key),actors,['115254','131041']).map(a=>a.id)),new Set(['115254','131041']));
 assert.equal(oh.creditDetails['kofic:20111031'].roleNameLabel,'Озвучивание');
 assert.equal(oh.creditDetails['kofic:20131263'].roleNameLabel,'Озвучивание');
 assert.equal(oh.credits.find(c=>c.key==='tvmaze:22987').roleKind,'support');
 assert.equal(oh.credits.find(c=>c.key==='tvmaze:20768').roleKind,'support');
 assert.equal(oh.creditCasts['kofic:20080359'].posterUrl,undefined);
 assert.ok(oh.creditCasts['kofic:20090372'].posterUrl.startsWith('https://siff.kr/'));
 assert.ok(lee.creditCasts['kofic:20110748'].posterUrl.startsWith('https://kobis.or.kr/'));
 assert.equal(lee.creditCasts['kofic:20110748'].cast.length,1);
});
