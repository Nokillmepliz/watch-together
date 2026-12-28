import test from 'node:test';import assert from 'node:assert/strict';import {actors,loadActor,actorCatalogMembers} from '../actor-registry.js';import {catalog} from '../catalog.js';import {actorCreditInCatalog} from '../actor-filmography.js';
test('three exact profiles and scoped catalogue roles, known filmographies',async()=>{
 const rows=[['84195','25723','Сон Ми Ын',19],['84194','45541','Со Джун Ён',15],['84338','69341','Ким Джин Хи',19]];
 assert.equal(actors.length,454);
 for(const [actor,id,role,count] of rows){const a=await loadActor(actor);assert.equal(a.credits.length,count);assert.match(a.portrait,/^https:\/\/upload\.wikimedia\.org\//);assert.ok(a.biography.sources.some(s=>s.url.startsWith('https://creativecommons.org/licenses/')));const c=a.credits.find(c=>c.id===id);assert.equal(actorCreditInCatalog(c,catalog).id,id);assert.equal(a.creditDetails[c.key].roleName,role);const member=actorCatalogMembers[id].find(x=>x.actorId===actor);assert.equal(member.role,role);assert.ok(!member.rolePhoto)}
 const lee=await loadActor('84194');assert.equal(lee.creditDetails['tvmaze:29554'].roleOriginal,'Jung Jung Won');assert.ok(lee.creditDetails['tvmaze:29554'].roleSources.some(s=>s.url.includes('programs.sbs.co.kr')));
 const three=await Promise.all(rows.map(x=>loadActor(x[0])));assert.deepEqual(three[0].creditCasts['kofic:20080890'],three[2].creditCasts['kofic:20080890']);
});