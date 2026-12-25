import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalog,catalogByNewestAddition,latestAddedIds} from '../catalog.js';
import {createState,filterCatalog,setRating} from '../model.js';

test('newly published cards lead default catalogue without disturbing existing IDs or relative order',()=>{
 const ids=films=>films.map(f=>f.id);
 assert.deepEqual(ids(catalogByNewestAddition.slice(0,latestAddedIds.length)),latestAddedIds);
 assert.equal(new Set(latestAddedIds).size,latestAddedIds.length);
 assert.ok(latestAddedIds.every(id=>catalog.some(f=>f.id===id)));
 assert.equal(catalogByNewestAddition.length,catalog.length);
 assert.equal(new Set(ids(catalogByNewestAddition)).size,catalog.length);
 assert.deepEqual(ids(catalogByNewestAddition.filter(f=>!latestAddedIds.includes(f.id))),ids(catalog.filter(f=>!latestAddedIds.includes(f.id))));
 const state=createState();
 assert.equal(filterCatalog(catalogByNewestAddition,state)[0].id,'9615173');
 assert.equal(filterCatalog(catalogByNewestAddition,state,{query:'Хороший партнёр 2'})[0].id,'206764');
 setRating(state,'62357',10);
 assert.equal(filterCatalog(catalogByNewestAddition,state,{sort:'rating-desc'})[0].id,'62357');
 assert.equal(filterCatalog(catalogByNewestAddition,state,{status:'unwatched'})[0].id,'62357');
});
