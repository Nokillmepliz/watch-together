import test from 'node:test';
import assert from 'node:assert/strict';
import {DESCRIPTION_SIZE_KEY,normalizeDescriptionSize,readDescriptionSize,saveDescriptionSize} from '../preferences.js';

test('description font defaults to 16 and accepts only the 14/16/18 presets',()=>{
 assert.equal(readDescriptionSize({getItem:()=>null}),16);
 for(const size of [14,16,18])assert.equal(normalizeDescriptionSize(String(size)),size);
 for(const size of [null,undefined,'bad',17,0,100,''])assert.equal(normalizeDescriptionSize(size),16);
});
test('description size is remembered in the local browser, isolated from other devices',()=>{
 const values=new Map();
 const storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
 assert.equal(saveDescriptionSize(storage,18),18);
 assert.equal(values.get(DESCRIPTION_SIZE_KEY),'18');
 assert.equal(readDescriptionSize(storage),18);
 assert.equal(readDescriptionSize({getItem:()=>null}),16);
 assert.equal(saveDescriptionSize(storage,14),14);
 assert.equal(readDescriptionSize(storage),14);
});
test('description preference works in memory when browser storage is blocked',()=>{
 const inaccessible={getItem(){throw Error('disabled')},setItem(){throw Error('disabled')}};
 assert.equal(readDescriptionSize(inaccessible),16);
 assert.equal(saveDescriptionSize(inaccessible,18),18);
});
