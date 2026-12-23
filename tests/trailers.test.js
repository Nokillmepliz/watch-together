import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from '../catalog.js';
import {watchLinks as originalWatchLinks} from '../watch-links.js';
import {newWatchLinks} from '../catalog-added.js';
import {trailers,trailerOptions,trailerForFilm,trailerUrl,trailerEmbed} from '../trailers.js';
import {watchLinks,confirmedWatchLinks} from '../watch-links-expanded.js';
test('all available trailers have unique verified embed IDs; unavailable trailer is hidden',()=>{
 assert.ok(Object.keys(trailers).length>100);
 assert.equal(new Set(Object.values(trailers)).size,Object.keys(trailers).length);
 for(const [i,{id}] of catalog.entries()){
  const video=trailers[id];if(!video){assert.ok(i>=17);continue}assert.match(video,/^[\w-]{11}$/);
  const u=new URL(trailerEmbed(video));assert.equal(u.origin,'https://www.youtube.com');
  assert.equal(u.pathname,'/embed/'+video);assert.equal(u.searchParams.get('autoplay'),'1');
  assert.equal(new URL(trailerUrl(video)).searchParams.get('v'),video);
 }
 for(const bad of [null,'','../evil','<script>','https://x.com','x'.repeat(12)])assert.equal(trailerEmbed(bad),'');
});
test('approved provider URLs follow the agreed order without duplicates',()=>{
 const providers=['Кинопоиск','Okko','Иви','Wink','DoramaLand','DoramClub','Doramastart','Doramy.info','PREMIER','viju','Netflix','Dorama.city','WeTV'];
 const domains=['www.kinopoisk.ru','okko.tv','www.ivi.tv','wink.ru','doramaland.studio','www.doramclub.com','doramastart.org','doramy.info','premier.one','viju.ru','www.netflix.com','dorama.city','wetv.vip'];
 for(const {id} of catalog){
  assert.ok(Array.isArray(watchLinks[id]));let prior=-1;
  for(const [i,x] of watchLinks[id].entries()){
   const position=providers.indexOf(x.label);
   const previous=watchLinks[id][i-1];
   if(position===prior && previous?.season===1)assert.equal(x.season,2);
   else assert.ok(position>prior);
   prior=position;
   const u=new URL(x.url);assert.equal(u.protocol,'https:');
   assert.ok(u.hostname===domains[position]||u.hostname===domains[position].replace(/^www\./,'')||(position===0&&u.hostname==='hd.kinopoisk.ru'));
   assert.equal(x.playable,true);
  }
 }
});
test('the nine remaining titles have direct viewing pages, including separate seasons',()=>{
 const expected={
  '9735168':['Doramastart'], '52514':['Doramastart','Doramastart'],
  '9333713':['Doramastart','Doramy.info'], '91057001':['PREMIER','viju'],
  '65269':['Doramastart','Doramastart'], '942190':['Doramastart','Doramy.info'],
  '42966':['Netflix'], '1138111':['Dorama.city'], '75589':['Doramastart','Doramy.info','WeTV']
 };
 for(const [id,labels] of Object.entries(expected)){
  const pages=confirmedWatchLinks(id);
  assert.deepEqual(pages.map(p=>p.label),labels,id);
  assert.equal(new Set(pages.map(p=>p.url)).size,labels.length);
  if(id==='52514'||id==='65269')assert.deepEqual(pages.map(p=>p.season),[1,2]);
 }
 assert.deepEqual(confirmedWatchLinks('9333713').map(p=>p.url),[
  'https://doramastart.org/dorama/u-babuli-est-talant/',
  'https://doramy.info/11716-chertova-babulja.html'
 ]);
 for(const film of catalog)assert.ok(confirmedWatchLinks(film.id).length,film.title);
});
test('title pages follow the original links and point to distinct titles',()=>{
 const land=new Set(),club=new Set();
 for(const {id} of catalog){
  const original=originalWatchLinks[id]??newWatchLinks[id];
  assert.deepEqual(watchLinks[id].slice(0,original.length),original);
  for(const {label,url} of confirmedWatchLinks(id)){
   if(label==='DoramaLand'){
    assert.match(url,/^https:\/\/doramaland\.studio\/[a-z0-9_]+_\d+$/);
    assert.ok(!land.has(url));land.add(url);
   }
   if(label==='DoramClub'){
    assert.match(url,/^https:\/\/www\.doramclub\.com\/\d+-[a-z0-9-]+$/);
    assert.ok(!club.has(url));club.add(url);
   }
  }
 }
 assert.equal(land.size,64);
 assert.equal(club.size,127);
 assert.deepEqual(confirmedWatchLinks('65502').map(x=>x.url),['https://doramaland.studio/slava_25','https://www.doramclub.com/2336-the-glory']);
 assert.equal(confirmedWatchLinks('9440').at(-1).url,'https://www.doramclub.com/5231-signal');
});
test("unavailable and information-only providers are hidden",()=>{
 const before=confirmedWatchLinks("62357");
 assert.deepEqual(before.map(x=>x.label),["DoramaLand","DoramClub"]);
 assert.deepEqual(confirmedWatchLinks("86298").map(x=>x.label),["Кинопоиск","Wink","DoramClub"]);
 watchLinks["62357"].push({label:"Кинопоиск",url:"https://www.kinopoisk.ru/series/4934994/",playable:false});
 try{assert.deepEqual(confirmedWatchLinks("62357"),before)}finally{watchLinks["62357"].pop()}
});

test("restored direct cinema pages, not generic title catalog",()=>{
 const expected={"16150":"4d1d066e92763bdf83eae483120b2adf","36183":"4905ddf8d582025d82b21435f101729c","42529":"486f23a90659d67d95f29ea7d73e0ab9","9440":"4718d68d065202b0a958933989a6e4e6"};
 for(const [id,hash] of Object.entries(expected)){
  assert.equal(confirmedWatchLinks(id)[0].url,"https://hd.kinopoisk.ru/film/"+hash);
 }
 assert.deepEqual(confirmedWatchLinks("7269").map(x=>x.label),["Okko","Wink","DoramClub"]);
});

test('localized Seobok trailer is a separate optional choice',()=>{
 assert.equal(catalog.find(f=>f.id==='9586047').title,'Со Бок');
 assert.equal(trailers['9586047'],'JbHK_OKf7L0');
 assert.deepEqual(trailerOptions('9586047'),[
  {language:'original',label:'Трейлер',id:'JbHK_OKf7L0'},
  {language:'ru',label:'Русский трейлер',id:'t-aLb-zN660'}
 ]);
 assert.equal(new URL(trailerEmbed(trailerForFilm('9586047','ru'))).pathname,'/embed/t-aLb-zN660');
 assert.equal(trailerOptions('62357').length,1);
 assert.deepEqual(trailerOptions('unknown'),[]);
});

import {externalTrailerOptions} from '../trailers.js';
test('all 139 titles have verified YouTube or external trailer options, with separate Russian alternative',()=>{
 assert.equal(catalog.length,139);assert.equal(catalog.filter(f=>trailerOptions(f.id).length).length,135);
 for(const film of catalog){const original=trailerOptions(film.id).filter(t=>t.language==='original').concat(externalTrailerOptions(film).filter(t=>t.language==='original'));assert.equal(original.length,1,film.title);for(const t of externalTrailerOptions(film))assert.equal(new URL(t.url).protocol,'https:')}
 assert.deepEqual(externalTrailerOptions(catalog.find(f=>f.id==='18853')).map(t=>[t.language,t.provider]),[['original','Viki'],['ru','Иви']]);
 assert.equal(externalTrailerOptions(catalog.find(f=>f.id==='1138111'))[0].provider,'Cine21');
 assert.equal(trailerForFilm('3525'),'fwT4JyxY5ok');assert.equal(trailerForFilm('942190'),'VU1ah3RxIww');assert.equal(trailerForFilm('9333713'),'_Vyy45t6DFw');assert.equal(trailerForFilm('58349'),'AuKnK3Sxf2E');assert.equal(trailerForFilm('55521'),'1W7EIqjVtp8');assert.equal(trailerForFilm('64922'),'HkQDtUJIQqQ');
});

test('Russian videos keep one original, use distinct links and label teasers and seasons',()=>{
 const localized=catalog.flatMap(f=>[...trailerOptions(f.id),...externalTrailerOptions(f)].filter(t=>t.language==='ru').map(t=>({...t,film:f.id})));
 assert.equal(new Set(localized.map(t=>t.film)).size,70);
 assert.equal(new Set(localized.map(t=>t.id||t.url)).size,localized.length);
 for(const t of localized){
  if(t.id){
   assert.match(t.id,/^[\w-]{11}$/);
   assert.notEqual(t.id,trailers[t.film]);
  }else if(t.provider==='Иви')assert.match(t.url,/^https:\/\/www\.ivi\.tv\/watch\/[\w-]+\/trailers\/\d+(?:\?serieId=\d+)?$/);
  else if(t.provider==='Кинопоиск')assert.match(t.url,/^https:\/\/(?:www\.kinopoisk\.ru\/film\/\d+\/video\/\d+\/|hd\.kinopoisk\.ru\/film\/[a-f0-9]{32})$/);
  else assert.fail('Unexpected Russian video provider '+t.provider);
 }
 assert.equal(externalTrailerOptions('9426')[0].label,'Русский трейлер · Кинопоиск');
 assert.equal(externalTrailerOptions('9426')[0].url,'https://hd.kinopoisk.ru/film/45f3d287a7a46ab68be50c7ae501a710');
 assert.equal(externalTrailerOptions('16150').find(t=>t.language==='ru').label,'Русский фрагмент');
 assert.equal(externalTrailerOptions('42966')[0].label,'Русский тизер');
 assert.equal(trailerOptions('49996')[1].label,'Русский тизер');
 assert.deepEqual(externalTrailerOptions('56626').map(t=>t.label),['Русский трейлер · сезон 2','Русский трейлер · сезон 3']);
});

 test('Kinopoisk HD trailer buttons are available for the 21 verified pages, with language unconfirmed',()=>{
 const hd=catalog.flatMap(f=>externalTrailerOptions(f).filter(t=>t.language==='unverified').map(t=>({...t,film:f.id})));
 assert.equal(hd.length,21);assert.equal(new Set(hd.map(t=>t.film)).size,21);
 for(const t of hd){assert.equal(t.label,'Трейлер · Кинопоиск');assert.equal(t.provider,'Кинопоиск');assert.match(t.url,/^https:\/\/hd\.kinopoisk\.ru\/film\/[a-f0-9]{32}$/);}
 assert.equal(externalTrailerOptions('49996').find(t=>t.language==='unverified').provider,'Кинопоиск');
 });
