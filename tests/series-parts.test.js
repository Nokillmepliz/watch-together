import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from '../catalog.js';
import {createState,setStatus,setRating,getStatus,getRating,addComment,filterCatalog} from '../model.js';
import {seriesParts,seriesPartsLabel,partEpisodeLabel} from '../series-parts.js';
const glory=catalog.find(f=>f.id==='65502');
test('The Glory has one official entry with 16 episodes split into two parts',()=>{
  assert.equal(catalog.filter(f=>f.original==='The Glory').length,1);
  assert.equal(glory.episodes,16);
  assert.deepEqual(seriesParts[glory.id].parts.map(p=>[p.episodes,p.year,p.released]),[[8,2022,'2022-12-30'],[8,2023,'2023-03-10']]);
  assert.equal(seriesPartsLabel(glory),'2 части · 16 серий');
  assert.equal(partEpisodeLabel(8),'8 серий');
  assert.equal(seriesPartsLabel(catalog.find(f=>f.id!=='65502')),'');
});
test('Part aliases resolve to one existing card and preserve all current data',()=>{
  const state=createState();
  setStatus(state,glory.id,'watched');setRating(state,glory.id,9);addComment(state,glory.id,'Смотрели вместе',false,'test-part-comment','2026-12-25');
  for(const query of ['Слава 1','Слава 2','Слава часть 2','The Glory Part 2','  THE   GLORY  PART 1  ']){
    assert.deepEqual(filterCatalog(catalog,state,{query}).map(f=>f.id),[glory.id]);
    assert.deepEqual(filterCatalog(catalog,state,{query,status:'watched'}).map(f=>f.id),[glory.id]);
    assert.equal(filterCatalog(catalog,state,{query,status:'want'}).length,0);
  }
  assert.equal(getStatus(state,glory.id),'watched');assert.equal(getRating(state,glory.id),9);
  assert.equal(state.comments.find(c=>c.id==='test-part-comment').film,glory.id);
  assert.ok(filterCatalog(catalog,state,{query:'The Glory'}).some(f=>f.id===glory.id));
});
