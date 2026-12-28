import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog,catalogByNewestAddition} from '../catalog.js';
import {createState,filterCatalog,setStatus,setCatalogType,getCatalogType,matchesCatalogType} from '../model.js';
test('four catalogue types combine with search, status and genre',()=>{
 const state=createState();
 const count=type=>filterCatalog(catalogByNewestAddition,state,{type}).length;
 assert.deepEqual(['all','film','series','show'].map(count),[152,13,133,6]);
 assert.equal(filterCatalog(catalog,state,{type:'series',query:'Бриджертоны'})[0]?.id,'42966');
 assert.equal(filterCatalog(catalog,state,{type:'series',query:'Мистер Планктон'})[0]?.id,'80048');
 assert.equal(filterCatalog(catalog,state,{type:'film',query:'Бриджертоны'}).length,0);
 assert.ok(filterCatalog(catalog,state,{type:'show'}).some(f=>f.id==='93860'));
 setStatus(state,'80048','want');
 assert.ok(filterCatalog(catalog,state,{type:'series',status:'want'}).some(f=>f.id==='80048'));
 assert.ok(filterCatalog(catalog,state,{type:'series',genre:'Романтика'}).every(f=>matchesCatalogType(f,'series')&&f.genres.includes('Романтика')));
 try{setCatalogType('show');assert.equal(getCatalogType(),'show');assert.equal(filterCatalog(catalog,state).length,6);assert.equal(filterCatalog(catalog,state,{type:'all'}).length,152);}finally{setCatalogType('all')}
 assert.equal(setCatalogType('unexpected'),'all');
});