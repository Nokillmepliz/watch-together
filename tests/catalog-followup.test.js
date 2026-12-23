import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {catalog} from '../catalog.js';
import {trailers} from '../trailers.js';
import {confirmedWatchLinks} from '../watch-links-expanded.js';
test('identified import titles are complete without duplicate IDs',()=>{
 for(const [id,year,video] of [['52863',2021,'zQCOdcBAWtU'],['2826',2013,'bq757vTgsJA']]){
  const matching=catalog.filter(f=>f.id===id);
  assert.equal(matching.length,1);
  const film=matching[0];assert.equal(film.year,year);
  assert.equal(film.episodes,16);assert.equal(film.stills.length,5);
  assert.ok(film.stills.every(s=>s.nativeWidth>=1920));
  for(const asset of [film.poster,film.backdrop,...film.stills.map(s=>s.full)]){
   assert.ok(existsSync(new URL('../'+asset.replace(/^\.\//,''),import.meta.url)));
  }
  assert.equal(trailers[id],video);
  assert.deepEqual(confirmedWatchLinks(id).map(x=>x.label),['Okko','Иви','Wink']);
 }
});

test('Seobok has five real gallery entries and local full-frame fallbacks',()=>{
 const f=catalog.find(f=>f.id==='9586047');
 assert.equal(f.stills.length,5);
 assert.equal(f.stillsSource,'TMDB');
 assert.equal(f.stills.filter(s=>s.nativeWidth===3840).length,2);
 assert.equal(new Set(f.stills.map(s=>s.large)).size,5);
 for(const s of f.stills){
  assert.ok(s.nativeWidth>=1920);
  assert.ok(existsSync(new URL('../'+s.full.replace(/^\.\//,''),import.meta.url)));
  assert.equal(s.sourceLabel,'TMDB');
 }
});
