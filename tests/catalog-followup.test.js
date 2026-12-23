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
