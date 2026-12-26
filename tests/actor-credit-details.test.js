import test from 'node:test';
import assert from 'node:assert/strict';
import {pilotActors} from '../actor-data.js';
import {actorCreditDetails} from '../actor-credit-details.js';

test('actor-specific plot metadata references real pilot credits and verifiable HTTPS sources',()=>{
 const actors=new Map(pilotActors.map(a=>[a.id,a]));
 for(const [actorId,details] of Object.entries(actorCreditDetails)){
  const actor=actors.get(actorId);
  assert.ok(actor,`unknown pilot actor ${actorId}`);
  const credits=new Set(actor.credits.map(c=>c.key));
  for(const [key,detail] of Object.entries(details)){
   assert.ok(credits.has(key),`unknown credit ${actorId} / ${key}`);
   assert.ok(detail.synopsis||detail.roleName||detail.roleDetail||detail.synopsisUnavailable===true,`empty detail ${actorId} / ${key}`);
   assert.ok(Array.isArray(detail.sources)&&detail.sources.length,`missing source ${actorId} / ${key}`);
   for(const source of detail.sources){
    assert.ok(source.label);
    assert.equal(new URL(source.url).protocol,'https:');
   }
   for(const prop of ['synopsis','roleName','roleDetail']){
    if(prop in detail) assert.equal(typeof detail[prop],'string',`${actorId}/${key} ${prop}`);
   }
   if('roleKind' in detail){
    assert.ok(['lead','main','support','guest','unknown'].includes(detail.roleKind),'valid role type');
    assert.ok(detail.roleSources?.length,'role type override requires a distinct verified role source');
    for(const source of detail.roleSources){assert.ok(source.label);assert.equal(new URL(source.url).protocol,'https:');assert.ok(detail.sources.some(x=>x.url===source.url));}
   }
  }
 }
});

test('all 125 pilot credits have a researched synopsis or an explicit source-checked gap; repeated works agree',()=>{
 const synopsisByWork=new Map();
 let credits=0;
 for(const actor of pilotActors)for(const credit of actor.credits){
  const detail=actorCreditDetails[actor.id]?.[credit.key];
  assert.ok(detail,`missing plot metadata: ${actor.id}/${credit.key}`);
  assert.ok(detail.synopsis?.trim().length>=100||detail.synopsisUnavailable===true,`no substantive plot or recorded gap: ${actor.id}/${credit.key}`);
  const synopsis=detail.synopsis||null;
  if(synopsisByWork.has(credit.key))assert.equal(synopsisByWork.get(credit.key),synopsis,`different plot for repeated credit ${credit.key}`);
  else synopsisByWork.set(credit.key,synopsis);
  credits++;
 }
 assert.equal(credits,125);
 assert.equal(synopsisByWork.size,119);
});
