import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash,webcrypto} from 'node:crypto';
import {catalog} from '../catalog.js';
import {pilotActors} from '../actor-data.js';
import {actorDirectory,actorCatalogMembers} from '../actor-index.js';
const expandedActors=await Promise.all(actorDirectory.map(a=>import('../actor-profiles/'+a.id+'.js').then(m=>m.default)));
import {actorCreditInCatalog} from '../actor-filmography.js';
import {actorCreditCasts} from '../actor-credit-casts.js';
import {exactCreditKey} from '../actor-favorites.js';
import vm from 'node:vm';
const manifest=JSON.parse(readFileSync(new URL('../still-cache-manifest.js',import.meta.url),'utf8').match(/self.WT_STILL_MANIFEST=(.+);/)[1]);
test('still cache allowlist contains exact public catalog variants only and local content revisions',()=>{
 const urls=new Set();
 for(const f of catalog)for(const still of f.stills)for(const r of [still,...(still.fallbacks||[])])for(const field of ['url','full','large','uhd','fallback'])if(r[field])urls.add(r[field]);
 const actorImages=new Set();
 const consider=value=>{
  if(typeof value!=='string')return;
  try{
   const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash)return;
   if((u.host==='image.tmdb.org'&&/^\/t\/p\/(?:original|w\d+)\/[^/]+\.(?:jpg|jpeg|png|webp)$/i.test(u.pathname))||
      (u.host==='static.tvmaze.com'&&/^\/uploads\/images\/(?:medium_portrait|original_untouched)\/\d+\/\d+\.(?:jpg|jpeg|png|webp)$/i.test(u.pathname))) actorImages.add(u.href);
  }catch{}
 };
 for(const rows of Object.values(actorCatalogMembers))for(const person of rows)consider(person.rolePhoto);
 for(const a of [...pilotActors,...expandedActors]){
  consider(a.portrait);consider(a.rolePhoto);
  for(const c of a.credits){
   const own=actorCreditInCatalog(c,catalog),entry=a.creditCasts?.[exactCreditKey(c)]||actorCreditCasts[exactCreditKey(c)];
   if(own){consider(own.poster);consider(own.posterFallback);continue}
   consider(entry?.posterUrl||c.poster);consider(c.poster);consider(c.posterOriginal);consider(entry?.posterAudit?.original);
   for(const r of entry?.posterAlternatives||[])consider(r?.url)
  }
 }
 assert.ok(actorImages.size>90);
 assert.ok(manifest.remote.length>3500);
 assert.ok(manifest.remote.every(u=>(urls.has(u)||actorImages.has(u))&&u.startsWith('https://')));
 assert.ok([...actorImages].every(u=>manifest.remote.includes(u)));
 assert.ok(!manifest.remote.some(u=>/movieposterdb|googleapis|oauth|access_token|private/i.test(u)));
 for(const [name,hash] of Object.entries(manifest.local)){
  assert.ok(urls.has('./assets/'+name));assert.match(name,/^\d+-still-\d+(?:-full|-large|-uhd)?\.webp$/);
  assert.equal(hash,createHash('sha256').update(readFileSync(new URL('../assets/'+name,import.meta.url))).digest('hex').slice(0,16));
 }
});
const script=readFileSync(new URL('../still-cache.js',import.meta.url),'utf8').replace('MAX_COUNT=800','MAX_COUNT=2');
function fixture(){
 const site='https://example.test/site/',urls=['https://images.test/a.png','https://images.test/b.png','https://images.test/c.png','https://images.test/d.png'];
 let now=1e9,fetches=0;const entries=new Map(),handlers={},cache={async keys(){return [...entries.keys()].map(url=>({url}))},async match(k){return entries.get(typeof k==='string'?k:k.url)?.clone()},async delete(k){return entries.delete(typeof k==='string'?k:k.url)},async put(k,r){entries.set(k,r.clone())}};
 const self={registration:{scope:site},WT_STILL_MANIFEST:{remote:urls,local:{}},addEventListener:(event,fn)=>{handlers[event]=fn}};
 vm.runInNewContext(script,{self,caches:{open:async()=>cache},URL,Headers,Response,Request,crypto:webcrypto,Date:{now:()=>now},createImageBitmap:async b=>({width:b.size,height:1,close(){}}),fetch:async(url)=>{fetches++;return new Response('png',{headers:{'content-type':'image/png','cache-control':String(url).endsWith('/d.png')?'private, max-age=31536000':'public, max-age=31536000'}})}});
 return {urls,entries,count:()=>fetches,time:ms=>now+=ms,async request(url,destination='image',method='GET'){
  let response;const pending=[];handlers.fetch({request:{url,method,destination,mode:'no-cors'},respondWith:p=>response=p,waitUntil:p=>pending.push(p)});
  if(!response)return false;
  await response;await Promise.all(pending);return true
 }};
}
test('on-demand byte cache survives repeated requests, expires, caps entries, skips private and non-image requests',async()=>{
 const f=fixture(),[a,b,c,d]=f.urls;
 assert.equal(await f.request(a,'script'),false);assert.equal(await f.request(a,'image','POST'),false);assert.equal(await f.request('https://auth.test/token'),false);
 assert.equal(f.count(),0);await f.request(a);assert.equal(f.count(),1);await f.request(a);assert.equal(f.count(),1);
 f.time(1);await f.request(b);f.time(1);await f.request(c);assert.equal(f.entries.size,2);assert.ok(!f.entries.has(a));
 await f.request(d);assert.ok(!f.entries.has(d));assert.equal(f.entries.size,2);
 f.time(7*24*60*60*1000);await f.request(c);assert.equal(f.count(),5);assert.equal(f.entries.size,1);
});
