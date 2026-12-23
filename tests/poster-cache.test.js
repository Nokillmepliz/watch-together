import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
const script=readFileSync(new URL('../poster-cache.js',import.meta.url),'utf8');
const expected=JSON.parse(script.match(/const POSTER_REVISIONS=Object\.freeze\((\{[^\n]*\})\);/)[1]);
const site='https://example.test/watch-together/';
const fixtures=()=>{
 const handlers={},entries=new Map();let fetches=0;
 const cache={async match(k){return entries.get(k)?.clone()},async put(k,r){entries.set(k,r.clone())},async keys(){return [...entries.keys()].map(url=>({url}))},async delete(r){return entries.delete(r.url)}};
 const self={registration:{scope:site},skipWaiting:async()=>{},clients:{claim:async()=>{}},addEventListener:(event,fn)=>{handlers[event]=fn}};
 vm.runInNewContext(script,{self,caches:{open:async()=>cache},URL,fetch:async()=>{fetches++;return new Response('poster',{headers:{'content-type':'image/webp'}})}});
 return {handlers,entries,count:()=>fetches,request(path,options={}){
  let promise;handlers.fetch({request:{url:new URL(path,site).href,method:'GET',destination:'image',...options},respondWith:p=>promise=p});return promise
 }}
};
test('poster revision manifest matches all local catalogue posters',()=>{
 const names=readdirSync(new URL('../assets/',import.meta.url)).filter(n=>/^\d+-poster\.webp$/.test(n));
 assert.equal(names.length,Object.keys(expected).length);
 for(const name of names)assert.equal(expected[name],createHash('sha256').update(readFileSync(new URL('../assets/'+name,import.meta.url))).digest('hex').slice(0,16));
});
test('posters cache on demand, repeat loads avoid network and Google/code are untouched',async()=>{
 const f=fixtures();assert.equal(f.count(),0);
 const name=Object.keys(expected)[0],path='assets/'+name;
 assert.equal(await (await f.request(path)).text(),'poster');assert.equal(f.count(),1);
 assert.equal(await (await f.request(path)).text(),'poster');assert.equal(f.count(),1);
 for(const path of ['index.html','app.js','assets/52863-still-1-full.webp','assets/52863-backdrop.webp','https://docs.google.com/file','https://sheets.googleapis.com/v4/spreadsheets/test','https://example.test/other/assets/'+name])assert.equal(f.request(path),undefined);
 assert.equal(f.request('assets/'+name,{destination:'script'}),undefined);
 assert.equal(f.request('assets/'+name,{method:'POST'}),undefined);
});
test('activation removes obsolete poster revisions and retains unchanged ones',async()=>{
 const f=fixtures(),name=Object.keys(expected)[0],path='assets/'+name;
 await f.request(path);const old=new URL(path+'?poster-rev=outdated',site).href;f.entries.set(old,new Response('obsolete'));
 let pending;f.handlers.activate({waitUntil:p=>pending=p});await pending;
 assert.equal(f.entries.size,1);assert.ok(!f.entries.has(old));await f.request(path);assert.equal(f.count(),1);
});
