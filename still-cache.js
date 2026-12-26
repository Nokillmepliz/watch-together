// A separate bounded device cache of public stills actually requested by <img>.
// CORS is used only for the exact generated public allowlist. Other sources use
// the browser HTTP cache, and no opaque/error/private responses are stored here.
(()=>{
 const manifest=self.WT_STILL_MANIFEST;
 if(!manifest)return;
 const CACHE='watch-together-public-stills-v1',TTL=7*24*60*60*1000;
 const MAX_BYTES=48*1024*1024,MAX_ITEM=8*1024*1024,MAX_COUNT=800;
 const assets=new URL('assets/',self.registration.scope),remote=new Set(manifest.remote);
 const local=manifest.local;
 const cacheKey=url=>{
  const u=new URL(url);
  if(u.origin===assets.origin&&u.pathname.startsWith(assets.pathname)&&!u.search&&!u.hash){
   const filename=u.pathname.slice(assets.pathname.length);
   if(Object.hasOwn(local,filename)){u.searchParams.set('still-rev',local[filename]);return u.href}
  }
  return remote.has(u.href)?u.href:null
 };
 const validKey=url=>{
  if(remote.has(url))return true;
  const u=new URL(url),rev=u.searchParams.get('still-rev');u.search='';
  return !!rev&&cacheKey(u.href)===url;
 };
 const info=response=>({at:Number(response?.headers.get('x-wt-still-at')),size:Number(response?.headers.get('x-wt-still-bytes'))});
 const fresh=({at,size})=>Number.isFinite(at)&&at>0&&at<=Date.now()&&Date.now()-at<TTL&&Number.isFinite(size)&&size>0&&size<=MAX_ITEM;
 let sequence=Promise.resolve();
 let index=null;
 const serial=fn=>{const task=sequence.then(fn,fn);sequence=task.catch(()=>{});return task};
 async function loadIndex(cache){
  if(index)return index;
  const next=new Map();
  for(const request of await cache.keys()){
   const response=await cache.match(request);const meta=info(response);
   if(validKey(request.url)&&fresh(meta))next.set(request.url,meta);
   else await cache.delete(request);
  }
  return index=next
 }
 async function trim(cache,entries){
  let bytes=[...entries.values()].reduce((sum,x)=>sum+x.size,0);
  for(const [key,meta] of [...entries].sort((a,b)=>a[1].at-b[1].at)){
   if(fresh(meta)&&entries.size<=MAX_COUNT&&bytes<=MAX_BYTES)continue;
   await cache.delete(key);entries.delete(key);bytes-=meta.size;
  }
 }
 async function save(key,response){
  try{
   if(!response?.ok||response.type==='opaque'||!/^image\/(?:webp|jpeg|png|avif|gif)(?:;|$)/i.test(response.headers.get('content-type')||''))return;
   const control=response.headers.get('cache-control')||'';
   if(/(?:^|,)\s*(?:no-store|private|no-cache)(?:[\s=,]|$)/i.test(control))return;
   if(remote.has(key)){const age=/(?:^|,)\s*max-age=(\d+)/i.exec(control);if(!age||Number(age[1])*1000<TTL)return;}
   const length=Number(response.headers.get('content-length'));if(length>MAX_ITEM)return;
   const blob=await response.blob();if(!blob.size||blob.size>MAX_ITEM)return;
   if(!remote.has(key)){
    const expected=new URL(key).searchParams.get('still-rev');
    const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))].map(x=>x.toString(16).padStart(2,'0')).join('').slice(0,16);
    if(digest!==expected)return
   }
   // Do not store a response unless its bytes actually decode as an image.
   if(typeof createImageBitmap!=='function')return;
   let decoded;try{decoded=await createImageBitmap(blob);if(!decoded.width||!decoded.height)return}finally{decoded?.close()}
   const at=Date.now(),headers=new Headers({'content-type':blob.type||response.headers.get('content-type'),'x-wt-still-at':String(at),'x-wt-still-bytes':String(blob.size)});
   const cache=await caches.open(CACHE);
   await serial(async()=>{
    const entries=await loadIndex(cache);
    await cache.put(key,new Response(blob,{status:200,headers}));entries.set(key,{at,size:blob.size});
    await trim(cache,entries)
   })
  }catch{/* quota, decode, or browser privacy mode: HTTP loading still works */}
 }
 async function handle(request,key,event){
  try{
   const cache=await caches.open(CACHE),cached=await cache.match(key);
   if(cached&&fresh(info(cached)))return cached;
   if(cached)await serial(async()=>{const entries=await loadIndex(cache);await cache.delete(key);entries.delete(key)});
  }catch{}
  let response;
  if(remote.has(key)&&request.mode==='no-cors'){
   // CORS hosts were verified. If an endpoint changes its policy, preserve the
   // original image request including its existing referrer policy.
   try{response=await fetch(key,{mode:'cors',credentials:'omit',referrerPolicy:request.referrerPolicy||'no-referrer',cache:'default'})}
   catch{return fetch(request)}
  }else response=await fetch(remote.has(key)?request:new Request(request,{cache:'reload'}));
  if(response.ok&&response.type!=='opaque')event.waitUntil(save(key,response.clone()));
  return response
 }
 self.addEventListener('activate',event=>event.waitUntil(serial(async()=>{
  try{const cache=await caches.open(CACHE);index=null;await trim(cache,await loadIndex(cache))}catch{}
 })));
 self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||req.destination!=='image')return;
  const key=cacheKey(req.url);if(!key)return;
  // Never reuse/store a credentialed CORS response, even if future UI introduces one.
  if(remote.has(key)&&req.mode==='cors'&&req.credentials==='include')return;
  // waitUntil is registered synchronously so background decode/write can safely
  // be extended by handle after the network result arrives.
  let finish;const done=new Promise(resolve=>finish=resolve);
  const wrapped={waitUntil:promise=>Promise.resolve(promise).finally(finish)};
  event.waitUntil(done);
  event.respondWith(handle(req,key,wrapped).catch(err=>{finish();throw err}).then(response=>{
   // Cache miss scheduling above owns finish; cache hits/no-store have no work.
   if(!response.ok||response.type==='opaque')finish();
   return response
  }).finally(()=>{if(!wrapped.scheduled)finish()}));
  const original=wrapped.waitUntil;wrapped.waitUntil=promise=>{wrapped.scheduled=true;return original(promise)};
 });
})();
