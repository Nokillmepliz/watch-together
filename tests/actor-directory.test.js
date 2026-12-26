import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from '../catalog.js';
import {actorDirectory,actorCatalogMembers,actorWorkAliases} from '../actor-index.js';
import {actors,actorById,loadActor,isActorId,actorRoute,parseActorRoute} from '../actor-registry.js';
import {actorWishKey,actorWishText,actorCreditInCatalog} from '../actor-filmography.js';
import {exactFilmKey,exactCreditKey,normalizeFavoriteIds,favoriteActorsForCredit} from '../actor-favorites.js';
test('every deployed actor profile has one identity, validated exact work keys and wish links',async()=>{
 assert.equal(new Set(actors.map(a=>a.id)).size,actors.length);
 for(const entry of actorDirectory){
  assert.ok(isActorId(entry.id));const a=await loadActor(entry.id);assert.equal(a.id,entry.id);
  assert.deepEqual(a.credits.map(exactCreditKey),entry.workKeys);
  assert.equal(new Set(entry.workKeys).size,entry.workKeys.length);
  assert.ok(entry.workKeys.every(Boolean));
  assert.ok(a.credits.every(c=>actorWishKey(actorWishText(c,a.name))===c.key));
  assert.ok(a.credits.every(c=>a.creditDetails[c.key]&&a.creditCasts[c.key]));
  assert.equal(actorById(entry.id),a);
 }
 assert.equal(await loadActor('__proto__'),null);assert.equal(parseActorRoute('actor/../x'),null);
});
test('catalog actor links refer to ready source-verified memberships and stable route context',()=>{
 for(const [id,members] of Object.entries(actorCatalogMembers)){
  const f=catalog.find(f=>f.id===id);assert.ok(f&&f.type!=='Шоу');const key=exactFilmKey(f);
  assert.equal(new Set(members.filter(x=>x.actorId).map(x=>x.actorId)).size,members.filter(x=>x.actorId).length);
  for(const row of members.filter(x=>x.actorId)){
   const a=actors.find(a=>a.id===row.actorId);assert.ok(a);
   assert.ok(a.workKeys?.includes(key)||a.credits?.some(c=>exactCreditKey(c)===key));
   const route=parseActorRoute(actorRoute(a.id,id));assert.equal(route.id,a.id);assert.equal(route.from,id==='61812'?null:id)
  }
 }
 for(const [id,alias] of Object.entries(actorWorkAliases)){
  const f=catalog.find(f=>f.id===id);assert.equal(alias.source,f.source);assert.equal(exactFilmKey(f),alias.key);
  assert.equal(exactFilmKey({...f,source:'https://example.test/unrelated'}),null);
  const c={id:alias.key.split(':')[1],key:alias.key,provider:alias.key.split(':')[0],kind:alias.kind,title:f.original,year:f.year};
  assert.equal(actorCreditInCatalog(c,catalog)?.id,id);
 }
});
test('same canonical film can be shared by favorites from two distinct actor profiles',async()=>{
 const iu=await loadActor('81266'),park=await loadActor('84309');
 assert.ok(iu&&park);
 for(const key of ['kofic:20198482','kofic:20159647']){
  const c=iu.credits.find(x=>x.key===key);assert.ok(c);
  assert.deepEqual(new Set(favoriteActorsForCredit(c,actors,['81266','84309']).map(a=>a.id)),new Set(['81266','84309']));
 }
 assert.deepEqual(new Set(normalizeFavoriteIds(['81987','84309','84309','invalid'])),new Set(['81987','84309']));
 assert.equal(iu.credits.filter(x=>['kofic:20192664','tvmaze:41759'].includes(x.key)).length,1);
});

test('expanded profiles share one reconciled cast record for a work',async()=>{
 const by=new Map();
 for(const entry of actorDirectory){const a=await loadActor(entry.id);for(const [k,v] of Object.entries(a.creditCasts)){if(by.has(k))assert.deepEqual(v,by.get(k));else by.set(k,v)}}
 const kim=await loadActor('86018'),kwak=await loadActor('100652');
 assert.ok(kim.credits.some(c=>c.key==='tvmaze:3633'&&c.roleKind==='lead'));
 assert.equal(kwak.credits.find(c=>c.key==='tvmaze:52656').roleKind,'support');
});

test('new shared movie credits count both actors and preserve explicit source limits',async()=>{
 const jung=await loadActor('157250'),kim=await loadActor('124612'),hae=await loadActor('118542');
 const key='kofic:20227684',c=jung.credits.find(x=>x.key===key);
 assert.ok(c&&kim.credits.some(x=>x.key===key));
 assert.deepEqual(jung.creditCasts[key],kim.creditCasts[key]);
 assert.equal(jung.creditCasts[key].complete,false);
 assert.deepEqual(new Set(favoriteActorsForCredit(c,actors,['157250','124612']).map(x=>x.id)),new Set(['157250','124612']));
 assert.equal(kim.creditDetails['kofic:20227523'].roleKind,'lead');
 assert.equal(hae.creditDetails['kofic:20224597'].roleNameLabel,'Озвучивание');
});

test('shared movie and screen recording preserve identity and voice role',async()=>{
 const a=await loadActor('162669'),b=await loadActor('131041'),k='kofic:20203702';
 assert.deepEqual(a.creditCasts[k],b.creditCasts[k]);
 assert.equal(a.creditDetails['tvmaze:33280'].roleKind,'support');
 assert.ok(a.creditCasts['kofic:20235789'].scope.includes('мюзикл'));
 assert.equal(b.credits.find(c=>c.key==='kofic:20126407').country,'США');
 assert.ok(b.creditDetails['kofic:20126407'].roleNameLabel.includes('корейский'));
});

test('Oh Jung Se shared exact credits, voice and supporting roles, and corrected rare film illustration',async()=>{
 const oh=await loadActor('115254'),lee=await loadActor('131041'),key='kofic:20090927';
 assert.equal(oh.credits.length,95);
 assert.deepEqual(oh.creditCasts[key],lee.creditCasts[key]);
 assert.deepEqual(new Set(favoriteActorsForCredit(oh.credits.find(c=>c.key===key),actors,['115254','131041']).map(a=>a.id)),new Set(['115254','131041']));
 assert.equal(oh.creditDetails['kofic:20111031'].roleNameLabel,'Озвучивание');
 assert.equal(oh.creditDetails['kofic:20131263'].roleNameLabel,'Озвучивание');
 assert.equal(oh.credits.find(c=>c.key==='tvmaze:22987').roleKind,'support');
 assert.equal(oh.credits.find(c=>c.key==='tvmaze:20768').roleKind,'support');
 assert.equal(oh.creditCasts['kofic:20080359'].posterUrl,undefined);
 assert.ok(oh.creditCasts['kofic:20090372'].posterUrl.startsWith('https://siff.kr/'));
 assert.ok(lee.creditCasts['kofic:20110748'].posterUrl.startsWith('https://kobis.or.kr/'));
 assert.equal(lee.creditCasts['kofic:20110748'].cast.length,1);
});

test('new cinema and TV supplemental memberships use exact identities and source-specific role images',async()=>{
 const b=await loadActor('84215'),s=await loadActor('86017'),m=await loadActor('84382'),l=await loadActor('84910'),j=await loadActor('170053'),o=await loadActor('115254');
 assert.deepEqual([b.credits.length,s.credits.length,m.credits.length,l.credits.length,j.credits.length],[21,28,22,23,15]);
 for(const [a,id,key] of [[b,'9586047','kofic:20183003'],[l,'9615173','kofic:20224882'],[o,'9435366','kofic:20150964'],[s,'18628','tvmaze:18628'],[m,'91455','tvmaze:91455'],[m,'86242','tvmaze:86242'],[j,'33840','tvmaze:33840'],[b,'45540','tvmaze:45540'],[s,'7139','tvmaze:7139']]){
  assert.ok(a.credits.some(c=>c.key===key));
  assert.equal(actorCreditInCatalog(a.credits.find(c=>c.key===key),catalog).id,id);
  assert.ok(actorCatalogMembers[id].some(r=>r.actorId===a.id));
 }
 assert.equal(m.koficPersonId,'20154601');
 assert.equal(m.credits.filter(x=>x.provider==='kofic').length,1);
 assert.equal(m.creditDetails['kofic:20110296'].roleName,'Со Ён');
 assert.equal(b.credits.find(c=>c.key==='tvmaze:45540').roleKind,'guest');
 assert.equal(j.credits.find(c=>c.key==='tvmaze:33840').roleKind,'support');
 assert.equal(m.creditCasts['tvmaze:15196'].episodeCasts[0].episodeId,'690646');
 assert.equal(actorCatalogMembers['9615173'].find(r=>r.actorId==='84910').rolePhotoSourceLabel,'NEW / JoyNews24');
 assert.equal(actorCatalogMembers['9586047'].find(r=>r.actorId==='84215').rolePhotoSourceLabel,'CJ ENM / JoyNews24');
 const shared='kofic:20124045';assert.ok(l.creditCasts[shared]);assert.equal(l.creditCasts[shared].cast.filter(x=>x.koficPersonId==='20127912').length,1);
});

test('expanded four profiles have exact identities, cast scope, and corrected broadcaster role',async()=>{
 const s=await loadActor('81862'),h=await loadActor('82141'),d=await loadActor('82146'),g=await loadActor('83498');
 assert.deepEqual([s.credits.length,h.credits.length,d.credits.length,g.credits.length],[21,20,18,22]);
 assert.deepEqual([s.koficPersonId,h.koficPersonId,d.koficPersonId,g.koficPersonId],['10037291','10090300','20111028','20172812']);
 assert.equal(s.creditDetails['tvmaze:2768'].roleName,'О Ён');
 assert.ok(s.creditCasts['tvmaze:2768'].cast.some(x=>x.tvmazeId==='81862'&&x.role==='О Ён'&&!x.characterId));
 assert.equal(h.creditCasts['kofic:20100326'].complete,false);
 assert.equal(d.creditCasts['kofic:20090914'].complete,false);
 assert.equal(g.creditDetails['kofic:20200622'].roleName,'Ли Джэ Сок');
 assert.equal(g.credits.find(x=>x.key==='kofic:20200622').roleKind,'support');
 assert.equal(s.credits.find(x=>x.key==='kofic:20101210').year,2008);
 assert.ok(actorCatalogMembers['7139'].some(x=>x.actorId==='83498'&&x.role==='Эдвард Со'));
 assert.equal(g.credits.find(x=>x.key==='tvmaze:7139').roleKind,'guest');
 assert.deepEqual(g.creditCasts['tvmaze:7139'],(await loadActor('86017')).creditCasts['tvmaze:7139']);
 const c=h.credits.find(x=>x.key==='tvmaze:2826');
 assert.deepEqual(new Set(favoriteActorsForCredit(c,actors,['82141','82146']).map(x=>x.id)),new Set(['82141','82146']));
});
test('each lazy actor module version is derived from the exact profile contents',async()=>{
 const {createHash}=await import('node:crypto');
 for(const a of actorDirectory){const profile=await loadActor(a.id);assert.equal(a.profileVersion,createHash('sha256').update(JSON.stringify(profile)).digest('hex').slice(0,12));}
});

test('reconciled duplicate source rows collapse only when exact identity evidence is compatible',async()=>{
 const p=await loadActor('124612'),lee=await loadActor('82146');
 const c=p.creditCasts['kofic:20156553'].cast;
 assert.equal(c.filter(x=>x.original==='KIM You-jung').length,1);
 assert.equal(c.filter(x=>x.original==='SEO Yea-ji').length,1);
 assert.equal(lee.creditCasts['tvmaze:31768'].cast.filter(x=>x.name==='Ём Джон А').length,1);
 assert.equal(p.creditCasts['kofic:20050232'].cast.filter(x=>x.original==='CHUNG Kyung-ho').length,2);
});

test('two new exact actor profiles share canonical work casts and release-specific media',async()=>{
 const l=await loadActor('84383'), c=await loadActor('84622');
 assert.deepEqual([l.credits.length,c.credits.length],[33,21]);
 assert.deepEqual([l.koficPersonId,c.koficPersonId],['20111341','20210306']);
 assert.equal(l.creditDetails['tvmaze:39025'].roleName,'Дон Ук');
 assert.ok(l.creditCasts['tvmaze:39025'].sources.some(s=>s.url.includes('programs.sbs.co.kr')));
 assert.equal(l.credits.filter(x=>x.key==='tvmaze:49996').length,1);
 assert.ok(l.creditCasts['tvmaze:49996'].sources.some(s=>s.url.includes('tale-of-the-nine-tailed-1938')));
 assert.ok(l.creditCasts['tvmaze:21717'].posterQualityNote.includes('650×979'));
 assert.ok(c.creditCasts['kofic:20151108'].posterQualityNote.includes('730×405'));
 assert.equal(c.creditDetails['kofic:20163602'].roleName,'Хе Джин');
 assert.equal(l.credits.find(x=>x.key==='tvmaze:42068').roleKind,'guest');
 assert.equal(c.credits.find(x=>x.key==='tvmaze:19331').roleKind,'guest');
 for(const [a,ids] of [[l,['16150','49996','58876']],[c,['14844','38606','77148']]])for(const id of ids){assert.ok(actorCatalogMembers[id].some(m=>m.actorId===a.id&&m.rolePhoto));}
 for(const [key,aid] of [['kofic:20197107','170053'],['kofic:20166602','115254']]){
  const a=await loadActor(aid);assert.deepEqual(a.creditCasts[key],c.creditCasts[key]);
  assert.deepEqual(new Set(favoriteActorsForCredit(c.credits.find(x=>x.key===key),actors,[aid,c.id]).map(x=>x.id)),new Set([aid,c.id]));
 }
 assert.ok(c.creditCasts['kofic:20166602'].posterUrl.includes('image.cine21.com'));
 assert.ok(!c.creditCasts['kofic:20166602'].posterQualityNote);
});

test('Ji Chang Wook and Lee Yi Kyung preserve exact film and television memberships',async()=>{
 const ji=await loadActor('84696'),lee=await loadActor('84874');
 assert.deepEqual([ji.credits.length,lee.credits.length],[33,38]);
 assert.deepEqual([ji.koficPersonId,lee.koficPersonId],['20187851','20124322']);
 assert.equal(ji.credits.filter(x=>x.key==='tvmaze:20072').length,1);
 assert.ok(ji.creditCasts['tvmaze:20072'].scope.includes('втором сезоне'));
 assert.equal(ji.credits.find(x=>x.key==='tvmaze:23376').roleKind,'guest');
 assert.ok(lee.creditCasts['tvmaze:34433'].scope.includes('два сезона'));
 assert.equal(lee.credits.find(x=>x.key==='tvmaze:86242').guestEpisodes,2);
 assert.equal(lee.credits.find(x=>x.key==='tvmaze:42529').guestEpisodes,1);
 assert.ok(lee.credits.some(x=>x.key==='kofic:20151228'));
 assert.ok(!lee.credits.some(x=>x.key==='kofic:20166345'));
 assert.equal(lee.credits.find(x=>x.key==='kofic:20257630').year,2026);
 assert.ok(lee.creditCasts['kofic:20257630'].posterQualityNote.includes('1920×965'));
 for(const [a,ids] of [[ji,['3350','26157','84807','9435366']],[lee,['32213','34433','72935','80363','9426','42529','3704','86242']]])for(const id of ids){assert.ok(actorCatalogMembers[id].some(m=>m.actorId===a.id&&m.rolePhoto));}
 for(const [key,a,id] of [['kofic:20100326',ji,'82141'],['kofic:20217826',lee,'100652']]){const other=await loadActor(id);assert.ok(other.creditCasts[key]);assert.deepEqual(a.creditCasts[key],other.creditCasts[key]);assert.equal(a.credits.find(c=>c.key===key).poster,other.credits.find(c=>c.key===key).poster);}
 assert.equal(actorCatalogMembers['84807'].find(x=>x.actorId===ji.id).rolePhotoSourceLabel,'Disney+ / Soompi: постер персонажа');
});

test('three new profiles preserve exact shared cinema and corrected role identity',async()=>{
 const l=await loadActor('115255'),m=await loadActor('117443'),a=await loadActor('119518'),oh=await loadActor('115254'),kyu=await loadActor('162669');
 assert.deepEqual([l.credits.length,m.credits.length,a.credits.length,oh.credits.length,kyu.credits.length],[32,23,21,95,28]);
 assert.deepEqual([l.koficPersonId,m.koficPersonId,a.koficPersonId],['10056083','20156418','20232067']);
 assert.ok(!l.credits.some(x=>x.key==='tvmaze:23934'||['19910056','19910030','19908451'].includes(x.id)));
 assert.equal(l.creditDetails['tvmaze:71833'].roleName,'Пак Ён У');
 assert.equal(m.creditDetails['tvmaze:63551'].roleName,'Кан Ми Джин');
 const seoul='kofic:20228414';assert.deepEqual(l.creditCasts[seoul],oh.creditCasts[seoul]);assert.deepEqual(l.creditCasts[seoul],kyu.creditCasts[seoul]);
 assert.deepEqual(new Set(favoriteActorsForCredit(l.credits.find(x=>x.key===seoul),actors,[l.id,oh.id,kyu.id]).map(x=>x.id)),new Set([l.id,oh.id,kyu.id]));
 assert.deepEqual(l.creditCasts['tvmaze:47911'],a.creditCasts['tvmaze:47911']);
 assert.ok(a.creditCasts['tvmaze:56626'].scope.includes('третьего сезона'));
 assert.ok(!m.creditCasts['kofic:20239655'].posterUrl&&!m.creditCasts['kofic:20217951'].posterUrl);
 for(const [p,ids] of [[l,['42120','46325','90035']],[m,['36184','66734','81891']],[a,['9426','45540','56626','57415','64232']]])for(const id of ids)assert.ok(actorCatalogMembers[id].some(o=>o.actorId===p.id&&o.rolePhoto));
 const kim=await loadActor('124612');assert.equal(kim.creditCasts['kofic:20050232'].posterUrl,l.creditCasts['kofic:20050232'].posterUrl);
 assert.ok(kim.creditCasts['kofic:20050232'].posterQualityNote.includes('620×884'));
});

test('three new profiles preserve exact work identity, film and television adaptations, and contextual role',async()=>{
 const lee=await loadActor('123441'),park=await loadActor('140687'),kim=await loadActor('149057'),se=await loadActor('115255');
 assert.deepEqual([lee.credits.length,park.credits.length,kim.credits.length],[33,31,25]);
 assert.deepEqual([lee.koficPersonId,park.koficPersonId,kim.koficPersonId],['10055447','20301589','20125838']);
 assert.ok(!park.credits.some(c=>c.key==='kofic:20217905'));
 assert.ok(lee.credits.some(c=>c.key==='kofic:20217905'));
 assert.equal(park.credits.filter(c=>['kofic:20180804','kofic:20194044'].includes(c.key)).length,1);
 assert.ok(park.creditCasts['kofic:20180804'].scope.includes('ScreenX'));
 assert.equal(kim.creditDetails['tvmaze:80054'].roleName,'Мо Ын');
 assert.equal(lee.creditDetails['tvmaze:85535'].roleName,'Чо Хён У');
 assert.ok(park.creditCasts['tvmaze:43687'].scope.includes('втором и третьем'));
 assert.equal(lee.credits.find(c=>c.key==='tvmaze:89542').roleKind,'guest');
 assert.equal(lee.credits.find(c=>c.key==='tvmaze:36183').guestEpisodes,1);
 assert.ok(kim.creditCasts['kofic:20232949'].posterUrl.includes('image.cine21.com'));
 assert.ok(kim.creditCasts['kofic:20126575'].posterQualityNote.includes('2000×1125'));
 assert.equal(kim.creditCasts['kofic:20126522'].posterUrl,undefined);
 assert.deepEqual(lee.creditCasts['kofic:20136060'],kim.creditCasts['kofic:20136060']);
 assert.deepEqual(lee.creditCasts['kofic:20266189'],se.creditCasts['kofic:20266189']);
 assert.deepEqual(new Set(favoriteActorsForCredit(lee.credits.find(c=>c.key==='kofic:20136060'),actors,[lee.id,kim.id]).map(x=>x.id)),new Set([lee.id,kim.id]));
 for(const [p,ids] of [[lee,['31843','38468','80363','36183']],[park,['44335','65502','69341','67633']],[kim,['16150','56626','80054']]])for(const id of ids)assert.ok(actorCatalogMembers[id].some(o=>o.actorId===p.id&&o.rolePhoto));
});

test('Chinese actor keeps canonical identity, Chinese wish country and separate animated work',async()=>{
 const a=await loadActor('250325');
 assert.equal(a.country,'Китай');assert.equal(a.credits.length,19);
 assert.equal(a.verifiedProviderIdentity.id,'235028605');
 assert.ok(a.credits.every(c=>c.country==='Китай'&&actorWishText(c,a.name).includes('— Китай, сериал.')));
 assert.equal(a.creditDetails['tvmaze:52806'].roleName,'Хэй Яньцзин (Чёрные очки)');
 assert.equal(a.creditDetails['tvmaze:63367'].roleNameLabel,'Озвучивание');
 assert.ok(!a.credits.some(c=>c.id==='63443'||c.id==='86226'));
 for(const id of ['71608','71818','75761']){
  assert.ok(actorCatalogMembers[id].some(c=>c.actorId===a.id&&c.rolePhoto));
  assert.equal(actorCreditInCatalog(a.credits.find(c=>c.id===id),catalog).id,id);
 }
 assert.equal(new Set(['71608','71818','75761'].map(id=>actorCatalogMembers[id].find(x=>x.actorId===a.id).rolePhoto)).size,3);
 const c=a.credits.find(c=>c.id==='85552');
 assert.equal(actorCreditInCatalog(c,[{id:'99999',title:c.title,year:c.year,country:'Южная Корея',type:'Сериал',source:'https://example.test/work'}]),null);
});

test('Song Joong Ki and Lee Jin Wook exact filmography, season scopes and new Tantara credit',async()=>{
 const s=await loadActor('85254'),l=await loadActor('65529'),h=await loadActor('81862');
 assert.deepEqual([s.credits.length,l.credits.length,h.credits.length],[31,36,21]);
 assert.deepEqual([s.koficPersonId,l.koficPersonId],['10037229','10057628']);
 assert.equal(s.credits.find(c=>c.id==='86193').country,'Япония');
 assert.equal(s.creditDetails['tvmaze:67633'].roleKind,'guest');
 assert.equal(l.creditDetails['tvmaze:46570'].roleName,'Пён Сан Ук');
 assert.ok(l.creditCasts['tvmaze:22632'].scope.includes('втором и третьем'));
 assert.ok(s.creditCasts['tvmaze:41812'].scope.includes('только в первом'));
 assert.ok(h.creditCasts['tvmaze:89632'].scope.includes('22 эпизода'));
 assert.equal(h.credits.find(c=>c.id==='89632').roleKind,'lead');
 for(const [a,ids] of [[s,['3525','9426','52656','67633','25723']],[l,['46570','78878']]])for(const id of ids){
  const c=a.credits.find(c=>c.id===id);assert.ok(c);assert.equal(actorCreditInCatalog(c,catalog)?.id,id);
  assert.ok(actorCatalogMembers[id].some(m=>m.actorId===a.id&&m.rolePhoto),id);
 }
});

 test('Yeo Jin Goo and Son Ye Jin verified identities, separate Apples, cinema context',async()=>{
 const a=await loadActor('75768'),b=await loadActor('81845');
 assert.deepEqual([a.credits.length,b.credits.length],[43,33]);
 assert.deepEqual([a.koficPersonId,b.koficPersonId],['10049790','10036883']);
 assert.ok(a.credits.some(c=>c.id==='20110019')&&a.credits.some(c=>c.id==='20050086'));
 assert.equal(a.creditDetails['tvmaze:49929'].roleKind,'guest');
 assert.ok(!b.credits.some(c=>c.id==='20265223'||c.id==='20166821'));
 assert.equal(actorCreditInCatalog(b.credits.find(c=>c.id==='20030003'),catalog)?.id,'942190');
 for(const [x,ids] of [[a,['42529','52863']],[b,['35256','42756','942190']]])for(const id of ids)assert.ok(actorCatalogMembers[id].some(m=>m.actorId===x.id&&m.rolePhoto),id);
 });

 test('Park Hae Jin and Jung Kyung Ho verified scopes, Chinese roles and namesake exclusion',async()=>{
 const a=await loadActor('82055'),b=await loadActor('82137');
 assert.deepEqual([a.credits.length,b.credits.length],[23,41]);
 assert.deepEqual([a.koficPersonId,b.koficPersonId],['20126329','10061581']);
 assert.ok(a.creditCasts['tvmaze:78050'].scope.includes('только во втором сезоне'));
 assert.ok(!actorCatalogMembers['78050']?.some(m=>m.actorId===a.id));
 assert.ok(a.creditCasts['tvmaze:61120'].scope.includes('шестисерийный'));
 assert.ok(a.credits.filter(c=>['18704','19591','24153'].includes(c.id)).every(c=>c.country==='Китай'));
 assert.ok(!b.credits.some(c=>c.id==='20148844'));
 assert.ok(b.credits.some(c=>c.id==='20116046'));
 assert.ok(b.creditCasts['tvmaze:46260'].scope.includes('обоих сезонах'));
 for(const [x,ids] of [[a,['3704','25723']],[b,['46260','64231','42756','79124']]])for(const id of ids)assert.ok(actorCatalogMembers[id].some(m=>m.actorId===x.id&&m.rolePhoto),id);
 });

 test('Jin Goo and Kim Ji Won identities, full Descendants cast, exact Doctor X and Witch contexts',async()=>{
 const a=await loadActor('86258'),b=await loadActor('88492');
 assert.deepEqual([a.credits.length,b.credits.length],[45,20]);
 assert.deepEqual([a.koficPersonId,b.koficPersonId],['10070417','20112261']);
 assert.ok(a.credits.some(c=>c.id==='20225539')&&!a.credits.some(c=>c.id==='20226712'));
 assert.ok(b.credits.some(c=>c.id==='14705')&&!b.credits.some(c=>c.id==='20152224'));
 assert.equal(a.creditDetails['tvmaze:9426'].roleName,'Со Дэ Ён');
 assert.equal(b.creditDetails['tvmaze:9426'].roleName,'Юн Мён Джу');
 const d=actorCatalogMembers['9426'];assert.equal(d.length,6);assert.ok(d.every(m=>m.actorId));
 assert.equal(actorCatalogMembers['91309'].length,17);
 assert.equal(actorCreditInCatalog(a.credits.find(c=>c.id==='20224882'),catalog)?.id,'9615173');
 for(const [x,ids] of [[a,['9426','9615173']],[b,['9426','67633','91309']]])for(const id of ids)assert.ok(actorCatalogMembers[id].some(m=>m.actorId===x.id&&m.rolePhoto),id);
 });

test('four additional identities, exact movie releases, scoped seasons and contexts',async()=>{
 const [a,b,c,d]=await Promise.all(['83273','86225','184074','376615'].map(loadActor));
 assert.deepEqual([a.credits.length,b.credits.length,c.credits.length,d.credits.length],[15,14,12,10]);
 assert.deepEqual([a.koficPersonId,b.koficPersonId,c.koficPersonId,d.koficPersonId],['20121744','20215506','20389527','20405247']);
 assert.ok(!a.credits.some(x=>['20223902','20256188'].includes(x.id)));
 assert.ok(b.credits.some(x=>x.id==='20159647'&&x.roleKind==='guest'));
 assert.ok(c.credits.some(x=>x.id==='20205252'&&x.year===2020));
 assert.ok(c.creditCasts['tvmaze:78050'].scope.includes('втором сезонах'));
 assert.ok(c.creditCasts['tvmaze:56626'].scope.includes('втором сезоне'));
 assert.ok(d.creditCasts['tvmaze:62248'].scope.includes('второй части'));
 assert.equal(d.credits.find(x=>x.id==='20250875').year,2026);
 for(const [x,ids] of [[a,['18853','65508','89784']],[b,['71229','89480']],[c,['38716','42529','52959','56626','78050','83378']],[d,['62248','64231','64232','85359']]])for(const id of ids)assert.ok(actorCatalogMembers[id].some(m=>m.actorId===x.id&&m.rolePhoto),id);
});

test('Yoon Jong Hoon, Lee Hyun Wook and Ryeoun, exact season and movie identities',async()=>{
 const [a,b,c]=await Promise.all(['107803','242910','274055'].map(loadActor));
 assert.deepEqual([a.credits.length,b.credits.length,c.credits.length],[29,29,18]);
 assert.deepEqual([a.koficPersonId,b.koficPersonId,c.koficPersonId],['10054507','20179151','20403650']);
 assert.ok(a.creditCasts['tvmaze:50469'].scope.includes('трёх сезонов'));
 assert.ok(a.creditCasts['tvmaze:64226'].scope.includes('обоих сезонах'));
 assert.ok(!a.credits.some(x=>['20149143','20179561'].includes(x.id)));
 assert.equal(b.credits.find(x=>x.id==='84279').year,2025);
 assert.equal(b.credits.find(x=>x.id==='20218169').year,2021);
 assert.ok(b.credits.some(x=>x.id==='82343')&&b.credits.some(x=>x.id==='81196'));
 assert.ok(b.creditCasts['tvmaze:63870'].scope.includes('втором сезоне'));
 assert.ok(c.creditCasts['tvmaze:64033'].scope.includes('втором сезоне'));
 assert.equal(c.credits.find(x=>x.id==='20255484').year,2026);
 assert.ok(b.credits.some(x=>x.id==='20141204'&&!x.poster));
 for(const [x,ids] of [[a,['50469','60970','86721']],[b,['62455','84279','89678']],[c,['64033','70384','89709']]])for(const id of ids)assert.ok(actorCatalogMembers[id].some(m=>m.actorId===x.id&&m.rolePhoto),id);
});


test('Han Hyo Joo, Sung Hoon, Jo Yoon Soo, and Kang Tae Oh: exact foreign and Korean works and IDs',async()=>{
 const [a,b,c,d]=await Promise.all(['92250','91416','427719','84694'].map(loadActor));
 assert.deepEqual([a.credits.length,b.credits.length,c.credits.length,d.credits.length],[29,22,8,22]);
 assert.deepEqual([a.koficPersonId,b.koficPersonId,c.koficPersonId,d.koficPersonId],['10087820','10035906',null,'20281650']);
 assert.equal(a.credits.find(x=>x.id==='35987').country,'США');
 assert.equal(a.credits.find(x=>x.id==='86193').country,'Япония');
 assert.ok(a.credits.some(x=>x.id==='95719'&&x.year===2026));
 assert.ok(!a.credits.some(x=>['20210963','20153031'].includes(x.id)));
 assert.ok(b.creditCasts['tvmaze:52797'].scope.includes('первых двух сезонах'));
 assert.ok(c.credits.every(x=>x.kind==='series'));
 assert.ok(d.creditCasts['tvmaze:38667'].scope.includes('Оба сезона'));
 assert.equal(d.creditDetails['tvmaze:20979'].roleName,'Кан Тхэ Пун');
 assert.ok(d.credits.some(x=>x.id==='20155445'&&x.year===2015&&x.poster));
 for(const [x,ids] of [[a,['64111','58028']],[b,['70384','71659','8634']],[c,['77943','84807']],[d,['62357','54146']]])for(const id of ids)assert.ok(actorCatalogMembers[id].some(m=>m.actorId===x.id&&m.rolePhoto),id);
});


test('Kwak Si Yang, Bae Soo Bin, Lim Ju Hwan and Cho Bo Ah: exact roles, exclusions and seasons',async()=>{
 const [a,b,c,d]=await Promise.all(['84905','82140','112158','84888'].map(loadActor));
 assert.deepEqual([a.credits.length,b.credits.length,c.credits.length,d.credits.length],[32,40,26,19]);
 assert.deepEqual([a.koficPersonId,b.koficPersonId,c.koficPersonId,d.koficPersonId],['20187987','10030161','10058796','20180677']);
 assert.ok(!a.credits.some(x=>['36718','20161409','20263668'].includes(x.id)));
 assert.ok(a.creditCasts['tvmaze:73181'].scope.includes('второго сезона'));
 assert.ok(a.creditCasts['tvmaze:78050'].scope.includes('12–13'));
 assert.ok(b.credits.some(x=>x.id==='20203')&&b.credits.some(x=>x.id==='2826'));
 assert.equal(b.creditDetails['kofic:20192689'].roleNameLabel,'Озвучивание');
 assert.ok(b.credits.some(x=>x.id==='20233995'&&!x.poster));
 assert.ok(!c.credits.some(x=>x.id==='20159405'));
 assert.ok(d.creditCasts['tvmaze:49996'].scope.includes('финале второго'));
 assert.ok(d.creditCasts['tvmaze:8533'].scope.includes('только во втором'));
 assert.ok(!d.credits.some(x=>x.id==='81646'));
 for(const [x,ids] of [[a,['7139','49255','78050','81891','87661']],[b,['2826','45922','86342']],[c,['7139','45541']],[d,['49996','69504']]])for(const id of ids)assert.ok(actorCatalogMembers[id].some(m=>m.actorId===x.id&&m.rolePhoto),id);
});
