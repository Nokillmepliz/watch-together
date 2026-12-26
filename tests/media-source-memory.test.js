import test from 'node:test';
import assert from 'node:assert/strict';
import {createMediaSourceMemory,mediaSourceKey,MEDIA_SOURCE_TTL,MEDIA_SOURCE_KEY} from '../media-source-memory.js';
const setup=()=>{let value=null,t=1e9;const storage={getItem:()=>value,setItem:(_,v)=>{value=v}};return {storage,mem:createMediaSourceMemory(storage,()=>t),time:ms=>t+=ms,raw:()=>JSON.parse(value)}};
test('persistent exact variant and source identity, expiry is not extended by reads or hits',()=>{
 const f=setup(),primary={url:'https://example.test/a.jpg',caption:'A'},alt=[{url:'https://example.test/b.jpg',caption:'B'}];
 const thumb=mediaSourceKey('thumbnail',primary,alt),full=mediaSourceKey('gallery',primary,alt);
 assert.notEqual(thumb,full);assert.notEqual(thumb,mediaSourceKey('thumbnail',primary,[{...alt[0],url:'https://example.test/c.jpg'}]));
 f.mem.remember(thumb,0);assert.equal(createMediaSourceMemory(f.storage,()=>1e9).get(thumb,1),0);
 assert.equal(f.mem.get(full,1),-1);f.time(MEDIA_SOURCE_TTL-10);f.mem.remember(thumb,0);f.time(10);assert.equal(f.mem.get(thumb,1),-1);
});
test('failed source forgotten immediately, latest choice wins, bounded and malformed storage tolerated',()=>{
 const f=setup();f.mem.remember('x',1);f.mem.forget('x',0);assert.equal(f.mem.get('x',2),1);
 f.mem.forget('x',1);assert.equal(f.mem.get('x',2),-1);
 for(let i=0;i<300;i++)f.mem.remember(String(i),0);
 assert.equal(f.raw().length,256);assert.equal(f.mem.get('0',1),-1);
 f.storage.setItem(MEDIA_SOURCE_KEY,'bad');assert.equal(f.mem.get('x',1),-1);
 const denied=createMediaSourceMemory({getItem(){throw Error()},setItem(){throw Error()}});assert.doesNotThrow(()=>denied.remember('x',0));assert.equal(denied.get('x',1),-1);
});
