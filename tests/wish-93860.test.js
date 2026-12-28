import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalog,catalogByNewestAddition} from '../catalog.js';
import {externalTrailerOptions} from '../trailers.js';
import {confirmedWatchLinks} from '../watch-links-expanded.js';
test('exact new SBS reality-show card uses verified distinct official gallery and separate trailer references',()=>{
 const rows=catalog.filter(f=>f.id==='93860');assert.equal(rows.length,1);const f=rows[0];
 assert.equal(f.type,'Шоу');assert.equal(f.episodes,6);assert.equal(f.runtime,66);assert.equal(catalogByNewestAddition[1].id,f.id);
 assert.equal(f.imageSources.posterOriginalWidth,2000);assert.equal(f.imageSources.posterOriginalHeight,3000);
 assert.equal(f.stills.length,11);assert.equal(new Set(f.stills.map(s=>s.full)).size,11);
 assert.ok(f.stills.every(s=>s.nativeWidth===1920&&s.nativeHeight===1080&&s.sourceLabel==='SBS International'&&new URL(s.full).hostname==='static.wixstatic.com'));
 assert.ok(!f.stills.some(s=>s.full===f.backdrop));assert.equal(f.participantGroups.length,2);
 assert.deepEqual(externalTrailerOptions(f).map(t=>[t.language,t.provider]),[['original','SBS'],['ru','Иви']]);
 assert.deepEqual(confirmedWatchLinks(f.id),[]);
});
