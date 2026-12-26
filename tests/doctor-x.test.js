import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalog,catalogByNewestAddition} from '../catalog.js';
import {trailers,trailerOptions} from '../trailers.js';
import {confirmedWatchLinks} from '../watch-links-expanded.js';
test('exact Korean Doctor X remake, 15 verified distinct scenes and official media',()=>{
 const f=catalog.find(f=>f.id==='91309');
 assert.equal(catalog.filter(f=>f.id==='91309').length,1);assert.equal(catalogByNewestAddition[0],f);
 assert.equal(f.year,2026);assert.equal(f.country,'Южная Корея');assert.equal(f.episodes,12);assert.equal(f.runtime,64);assert.match(f.original,/닥터X/);
 assert.equal(f.cast.length,17);assert.equal(f.castRoles.length,17);
 assert.equal(f.stills.length,15);assert.equal(new Set(f.stills.map(s=>s.full)).size,15);
 assert.ok(f.stills.every(s=>s.nativeWidth>=1920&&s.nativeHeight>=1080));
 assert.equal(f.imageSources.posterOriginalWidth,2000);assert.equal(f.imageSources.backdropOriginalWidth,3840);assert.match(f.posterFallback,/\.sbs\.co\.kr\//);
 assert.equal(trailers[f.id],'v6KNnhkLnnY');assert.equal(trailerOptions(f.id).length,1);assert.deepEqual(confirmedWatchLinks(f.id).map(x=>x.label),['Netflix','SBS']);
});
