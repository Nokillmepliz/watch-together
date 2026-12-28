import test from 'node:test';import assert from 'node:assert/strict';
import {catalog} from '../catalog.js';import {actorCatalogMembers,actors,loadActor} from '../actor-registry.js';
import {actorCreditInCatalog} from '../actor-filmography.js';import {externalTrailerOptions} from '../trailers.js';import {confirmedWatchLinks} from '../watch-links-expanded.js';
test('Mr. Plankton exact identity, official links and all linked cast profiles',async()=>{
 const f=catalog.find(f=>f.id==='80048');assert.equal(f.episodes,10);assert.equal(f.year,2024);assert.equal(f.stills.length,0);assert.equal(actors.length,449);assert.equal(catalog.length,152);
 const rows=actorCatalogMembers[f.id];assert.equal(rows.length,13);assert.equal(new Set(rows.map(r=>r.actorId)).size,13);assert.deepEqual(f.cast,rows.map(r=>r.name));for(const row of rows){const a=await loadActor(row.actorId);const c=a.credits.find(c=>c.key==='tvmaze:80048');assert.ok(c,row.name);assert.equal(actorCreditInCatalog(c,catalog).id,f.id);assert.ok(a.creditCasts[c.key].cast.some(r=>r.actorId==='tvmaze:'+a.id));assert.ok(!row.rolePhoto);}
 assert.deepEqual(confirmedWatchLinks(f.id),[]);assert.equal(externalTrailerOptions(f)[0].url,'https://www.youtube.com/watch?v=4U9GOFSHK90');
});
