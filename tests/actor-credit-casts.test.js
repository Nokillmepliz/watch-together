import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from '../catalog.js';
import {pilotActors} from '../actor-data.js';
import {actorCreditCasts} from '../actor-credit-casts.js';
import {actorCreditInCatalog} from '../actor-filmography.js';
import {exactFilmKey,exactCreditKey} from '../actor-favorites.js';
test('every exact pilot-credit work has a verified catalog or research cast',()=>{
 const credits=pilotActors.flatMap(a=>a.credits);
 const keys=new Set(credits.map(exactCreditKey));assert.ok(!keys.has(null));
 assert.equal(credits.length,125);assert.equal(keys.size,119);
 const linked=new Set(credits.filter(c=>{const f=actorCreditInCatalog(c,catalog);return f&&exactFilmKey(f)===exactCreditKey(c)}).map(c=>c.key));
 assert.equal(linked.size,8);assert.equal(Object.keys(actorCreditCasts).length,111);
 assert.deepEqual(new Set([...linked,...Object.keys(actorCreditCasts)]),keys);
});
test('source cast rows retain unique exact person identities and original names; pilot marks are independently confirmed',()=>{
 const pilot=new Map(pilotActors.map(a=>[a.id,new Set(a.credits.map(exactCreditKey))]));
 const norm=n=>n.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
 for(const [key,data] of Object.entries(actorCreditCasts)){
  assert.ok(data.cast.length||data.episodeCasts?.length,key);
  assert.ok(data.source||data.sources?.length,key);
  const groups=[data.cast,...(data.episodeCasts||[]).map(e=>e.cast)];
  for(const rows of groups){
   const names=new Set(),ids=new Set();
   for(const a of rows){
    assert.ok(a.name&&a.original,key);const n=norm(a.original);
    assert.ok(!names.has(n),key+': duplicate name '+a.original);names.add(n);
    const id=String(a.pilotActorId||a.tvmazeId||a.actorId||'').replace(/^tvmaze:/,'');
    if(id){assert.ok(!ids.has(id),key+': duplicate identity '+id);ids.add(id)}
    if(pilot.has(id))assert.ok(pilot.get(id).has(key),key+': unverified pilot '+id);
   }
  }
  if(key.startsWith('kofic:')){assert.equal(data.complete,false,key);assert.equal(data.cast.length,data.castTotal,key)}
 }
});
