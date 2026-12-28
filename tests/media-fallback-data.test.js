import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalog,catalogByNewestAddition} from '../catalog.js';
const expected=new Map([['64231',5],['18630',5],['91455',2],['71197',0],['9615173',0]]);
test('verified alternate images do not change film identity or primary TMDB originals',()=>{
 assert.equal(catalog.length,152);
 assert.deepEqual(catalogByNewestAddition.slice(0,8).map(f=>f.id),['80048','93860','91309','64231','18630','46570','86342','91455']);
 for(const [id,count] of expected){
  const film=catalog.find(f=>f.id===id);
  // The original five retain their verified TVmaze alternatives.
  const primary=film.stills.slice(0,5);
  assert.equal(primary.filter(s=>s.fallbacks?.length).length,count);
  assert.equal(film.backdropFallbacks?.length||0,id==='9615173'?0:1);
  assert.match(film.backdrop,/image\.tmdb\.org/);
  const candidates=[...(film.backdropFallbacks||[]),...primary.flatMap(s=>s.fallbacks||[])];
  assert.equal(new Set(candidates.map(a=>a.full||a.url)).size,candidates.length);
  for(const candidate of candidates){
   assert.match(candidate.url,/^https:\/\/static\.tvmaze\.com\//);
   assert.ok(candidate.nativeWidth>=1920 && candidate.nativeHeight>=1000);
   assert.match(candidate.sourceUrl,/^https:\/\/(?:api\.)?(?:www\.)?tvmaze\.com\//);
   if(candidate.full){assert.match(candidate.full,/^https:\/\/static\.tvmaze\.com\//);assert.ok(candidate.caption)}
  }
 }
 assert.equal(catalog.find(f=>f.id==='9615173').galleryAlternativeLink.label,'Официальная галерея KOFIC');
 assert.equal(catalog.find(f=>f.id==='71197').galleryAlternativeLink.label,'Галерея кадров на Douban');
 for(const id of ['46570','86342']){
  const f=catalog.find(f=>f.id===id);
  assert.equal(f.backdropFallbacks,undefined);assert.ok(f.stills.every(s=>!s.fallbacks));
 }
});
