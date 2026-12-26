// Cache only catalog posters; never cache page code, Google requests or private data.
// Regenerate POSTER_REVISIONS with scripts/refresh-poster-manifest.py after changing posters.
const POSTER_REVISIONS=Object.freeze({"1138111-poster.webp":"f405dd89747b2f32","14844-poster.webp":"f3511f9fca69bf87","15495-poster.webp":"3d03bf3288325865","16150-poster.webp":"2dd33fff06f3d0ee","18628-poster.webp":"83fe57ba266a63d1","18853-poster.webp":"9667715eb1300f03","23936-poster.webp":"47fa70311b7d5ad0","25723-poster.webp":"9f981df7132f2681","26157-poster.webp":"cf423b934b3b084b","2826-poster.webp":"c0d7ce1025d186f5","29783-poster.webp":"68568d26cde257f0","31843-poster.webp":"7d1765fdddde12ae","3199-poster.webp":"22f8616291087ee1","32213-poster.webp":"7235e9ae14b0d3aa","3350-poster.webp":"8ba1e8f968231033","33840-poster.webp":"f496ac527cc8d06b","34166-poster.webp":"15c04af4484f1267","34433-poster.webp":"471040570ed46bd2","3525-poster.webp":"de566e9b3f01ecda","35256-poster.webp":"91d74b4bb977bb4a","36183-poster.webp":"85bde38021bf45c6","36184-poster.webp":"0335020c9dd5d510","36718-poster.webp":"5fcc527b6afbc038","3704-poster.webp":"ce6698d000ac9f4a","37455-poster.webp":"a73a2249db61ad81","38468-poster.webp":"30872d7afe91c725","38606-poster.webp":"3c8132f9e29ebbaf","38716-poster.webp":"923374d4d4f4f73a","40400-poster.webp":"9e7a8a0d0ee0c3cf","40402-poster.webp":"19cb99aaa74a7780","41073-poster.webp":"d32e1ccc0d564f35","42120-poster.webp":"fccf5b659aa4e1bd","42529-poster.webp":"bbe190519ec2eac2","42756-poster.webp":"6a62d955f83874d5","42966-poster.webp":"73d1ff9bd1ecad42","44335-poster.webp":"da602a4703c9a4ba","45540-poster.webp":"f3012b6612d20958","45541-poster.webp":"f757147897fdf616","45922-poster.webp":"55a50e4b2613315b","46260-poster.webp":"3a5c8816d7aa0794","46325-poster.webp":"dd5c755dd888baaf","47199-poster.webp":"54f568b21bd5d703","48104-poster.webp":"91fbf349ba2f4908","4913-poster.webp":"cfc1d16396629148","49255-poster.webp":"c5cd9d752aa0b583","49996-poster.webp":"943bf90e00657499","50036-poster.webp":"351a14e839bc68ea","50469-poster.webp":"7fdb833710d1fb57","51568-poster.webp":"d6226bd3e1842258","52346-poster.webp":"f816b773c61a7bc3","52370-poster.webp":"a83e75418006fadc","52514-poster.webp":"4576890b22f6eaa1","52656-poster.webp":"50b6c141f75105ca","52863-poster.webp":"14d5568a2653b0b4","52959-poster.webp":"12751d4aa96f891b","54146-poster.webp":"61fcecbb3eeac04e","55452-poster.webp":"a4e4ac4dfc6261cc","55521-poster.webp":"14e46482f5fbb13a","56089-poster.webp":"6bd506c36c3ddefc","56626-poster.webp":"59b9ea605c18349a","57415-poster.webp":"2e613f943870acec","58028-poster.webp":"69246642076dc148","58349-poster.webp":"7b17f3ce0564396b","58876-poster.webp":"08311d250f1d3851","59985-poster.webp":"36e04c5536018747","60970-poster.webp":"6ce0317c613cddb8","61131-poster.webp":"acf4cf42950108ac","61812-poster.webp":"bd6a7e1739957dda","62221-poster.webp":"0c81af03b273906c","62248-poster.webp":"c4a494155c8a5707","62357-poster.webp":"dfdcf9bd89b71905","62455-poster.webp":"106d156107d94f54","64033-poster.webp":"62fd18a752242325","64111-poster.webp":"0c7ba7a5f02be8a8","64227-poster.webp":"ec09df963db96d29","64232-poster.webp":"1a2d8757f291c021","64922-poster.webp":"076ca7880161a017","65269-poster.webp":"5d8f28444102cf5b","65502-poster.webp":"4422e628cd34b364","65508-poster.webp":"1898b164ee178bb3","66547-poster.webp":"a3489c12198d43ec","66734-poster.webp":"3682870595bb18c4","66960-poster.webp":"6f92cf726bb3fb5d","67633-poster.webp":"0d6aeca2ec292d74","68117-poster.webp":"174127ed808bbe33","68335-poster.webp":"031a8269ac6dfc56","68562-poster.webp":"f7b7280c15e76070","69341-poster.webp":"614987cc870cd22c","69504-poster.webp":"269c49746e954959","70384-poster.webp":"105645e8ce251be4","71229-poster.webp":"96a15cb4bcf942ff","7139-poster.webp":"e3cb18c328530d57","71608-poster.webp":"2efc303abf662fcf","71659-poster.webp":"d3836751224e76da","71818-poster.webp":"c591f284c8d8c5fd","72131-poster.webp":"ba7cadb5d8f056aa","7269-poster.webp":"3be666fa85cd8760","72935-poster.webp":"7e57ee191141c946","74399-poster.webp":"7a97bf89cd48b825","74786-poster.webp":"b61c6665b9c0feb4","75084-poster.webp":"fd0d892c04421217","75589-poster.webp":"93dd763dfabc9ec9","75761-poster.webp":"0f9591dc4a14cac2","77145-poster.webp":"5bb6a9ccb588adda","77148-poster.webp":"5469b3a16268e50f","77943-poster.webp":"ee50b2705fb2f725","78050-poster.webp":"fa7ce7d3b080c8d2","78878-poster.webp":"6cf9ec58c86bd528","79124-poster.webp":"c38ab185a23a5068","80054-poster.webp":"09af2c428e84f8ed","80363-poster.webp":"36fc7896744881be","81357-poster.webp":"b1200bf0a361b38b","81891-poster.webp":"c5fb36122b52f091","83378-poster.webp":"80145f42498d796d","84279-poster.webp":"cd538cc2c4034c4d","84807-poster.webp":"39a6257c6f88d161","85359-poster.webp":"5457023c390141dc","86242-poster.webp":"1d1cc4a168281577","86298-poster.webp":"9625a9e0d0a013d0","8634-poster.webp":"a67f62aa973a3d9f","86721-poster.webp":"26c5e5167eee64f1","87661-poster.webp":"c43d9952af6df3c7","89480-poster.webp":"69cc03ef66054157","89678-poster.webp":"43dff32011a349b1","89709-poster.webp":"5891232eec4ccf86","89784-poster.webp":"d073e095dc7ee125","89805-poster.webp":"5b7d3fb35bc6ac8b","90035-poster.webp":"6fd9e2a1e1167a46","91057001-poster.webp":"f450899a634ab658","91269208-poster.webp":"984dd46690af3df3","9333713-poster.webp":"d978c0985ec27bcb","942190-poster.webp":"7ad87dace16eb75e","9426-poster.webp":"3b96995731b1700c","9435366-poster.webp":"f390a232dd60c934","9437109-poster.webp":"7188dee7c590dc96","9440-poster.webp":"65956d31915a7f51","9492008-poster.webp":"ebb512505422d466","9530254-poster.webp":"dd5bfb9f49f04948","9586047-poster.webp":"b6fde03d94c8ad33","9735168-poster.webp":"0e94845efc61751d","9801604-poster.webp":"3fed63057f9c9f74"});
const CACHE_NAME='watch-together-catalog-posters-v1';
const scope=new URL(self.registration.scope);
const assets=new URL('assets/',scope);
function posterKey(url){
 const parsed=new URL(url);
 if(parsed.origin!==assets.origin||!parsed.pathname.startsWith(assets.pathname))return null;
 const filename=parsed.pathname.slice(assets.pathname.length);
 if(!/^\d+-poster\.webp$/.test(filename)||!Object.hasOwn(POSTER_REVISIONS,filename))return null;
 const key=new URL(filename,assets);key.searchParams.set('poster-rev',POSTER_REVISIONS[filename]);
 return key.href
}
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 try{
  const cache=await caches.open(CACHE_NAME);
  for(const request of await cache.keys())if(posterKey(request.url)!==request.url)await cache.delete(request);
 }catch{}
 await self.clients.claim()
})()));
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET'||request.destination!=='image')return;
 const key=posterKey(request.url);if(!key)return;
 event.respondWith((async()=>{
  let cache;
  try{cache=await caches.open(CACHE_NAME);const cached=await cache.match(key);if(cached)return cached}catch{}
  const response=await fetch(request);
  if(cache&&response.ok&&/^image\/webp(?:;|$)/i.test(response.headers.get('content-type')||'')){
   try{await cache.put(key,response.clone())}catch{}
  }
  return response
 })());
});

// Same scope registration; a distinct cache and allowlist for actually opened frames.
if(typeof importScripts==='function')importScripts('./still-cache-manifest.js','./still-cache.js');
