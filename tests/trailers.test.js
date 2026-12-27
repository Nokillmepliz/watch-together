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
test('public watch links contain only official services and no duplicates',()=>{
 const providers=new Map([['Кинопоиск',['www.kinopoisk.ru','hd.kinopoisk.ru']],['Okko',['okko.tv']],['Иви',['www.ivi.tv']],['Wink',['wink.ru']],['PREMIER',['premier.one']],['viju',['viju.ru']],['Netflix',['www.netflix.com']],['WeTV',['wetv.vip']],['Viki',['www.viki.com']],['KION',['kion.ru']],['Prime Video',['www.primevideo.com']],['Movix',['movix.ru']],['SBS',['programs.sbs.co.kr']]]);
 let total=0,withLinks=0;
 for(const {id} of catalog){const links=confirmedWatchLinks(id);assert.ok(Array.isArray(links));if(links.length)withLinks++;
  assert.equal(new Set(links.map(x=>x.url)).size,links.length);
  for(const x of links){const u=new URL(x.url);assert.equal(x.playable,true);assert.equal(u.protocol,'https:');assert.ok(providers.get(x.label)?.includes(u.hostname));total++}
 }
 assert.equal(total,157);assert.equal(withLinks,82);
 assert.deepEqual(confirmedWatchLinks("86298").map(x=>x.label),["Кинопоиск","Wink"]);
 assert.deepEqual(confirmedWatchLinks("75589").map(x=>x.label),["WeTV"]);
 assert.deepEqual(confirmedWatchLinks("62357"),[]);
});
test('unavailable options are hidden and direct official links preserved',()=>{
 const before=confirmedWatchLinks("62357");watchLinks["62357"].push({label:"Кинопоиск",url:"https://www.kinopoisk.ru/series/4934994/",playable:false});
 try{assert.deepEqual(confirmedWatchLinks("62357"),before)}finally{watchLinks["62357"].pop()}
 const expected={"16150":"4d1d066e92763bdf83eae483120b2adf","36183":"4905ddf8d582025d82b21435f101729c","42529":"486f23a90659d67d95f29ea7d73e0ab9","9440":"4718d68d065202b0a958933989a6e4e6"};
 for(const [id,hash] of Object.entries(expected))assert.equal(confirmedWatchLinks(id)[0].url,"https://hd.kinopoisk.ru/film/"+hash);
 assert.deepEqual(confirmedWatchLinks("7269").map(x=>x.label),["Okko","Wink"]);
});

test('localized Seobok trailer is a separate optional choice',()=>{
 assert.equal(catalog.find(f=>f.id==='9586047').title,'Со Бок');
 assert.equal(trailers['9586047'],'JbHK_OKf7L0');
 assert.deepEqual(trailerOptions('9586047'),[
  {language:'original',label:'Трейлер',id:'JbHK_OKf7L0'},
  {language:'ru',label:'Русский трейлер',id:'t-aLb-zN660'}
 ]);
 assert.equal(new URL(trailerEmbed(trailerForFilm('9586047','ru'))).pathname,'/embed/t-aLb-zN660');
 assert.deepEqual(trailerOptions('89480'),[
  {language:'original',label:'Тизер',id:'vzKMSVmNn_Y'},
  {language:'ru',label:'Русский анонс',id:'bNq6AL_aQnI'},
  {language:'ru',label:'Русский фрагмент',id:'Rk8xe8I_HZY'}
 ]);
 assert.deepEqual(trailerOptions('89784'),[
  {language:'original',label:'Трейлер',id:'k5IDEniQNEk'},
  {language:'ru',label:'Трейлер с русскими титрами',id:'POIVlTpwIGE'}
 ]);
 assert.deepEqual(trailerOptions('unknown'),[]);
});

import {externalTrailerOptions} from '../trailers.js';
test('all 151 titles have verified YouTube or external trailer options, with separate Russian alternative',()=>{
 assert.equal(catalog.length,151);assert.equal(catalog.filter(f=>trailerOptions(f.id).length).length,146);
 for(const film of catalog){const original=trailerOptions(film.id).filter(t=>t.language==='original').concat(externalTrailerOptions(film).filter(t=>t.language==='original'));assert.equal(original.length,1,film.title);for(const t of externalTrailerOptions(film))assert.equal(new URL(t.url).protocol,'https:')}
 assert.deepEqual(externalTrailerOptions(catalog.find(f=>f.id==='18853')).map(t=>[t.language,t.provider]),[['original','Viki'],['ru','Иви']]);
 assert.equal(externalTrailerOptions(catalog.find(f=>f.id==='1138111'))[0].provider,'Cine21');
 assert.equal(trailerForFilm('3525'),'fwT4JyxY5ok');assert.equal(trailerForFilm('942190'),'VU1ah3RxIww');assert.equal(trailerForFilm('9333713'),'_Vyy45t6DFw');assert.equal(trailerForFilm('58349'),'AuKnK3Sxf2E');assert.equal(trailerForFilm('55521'),'1W7EIqjVtp8');assert.equal(trailerForFilm('64922'),'HkQDtUJIQqQ');
});

test('Russian videos keep one original, use distinct links and label teasers and seasons',()=>{
 const localized=catalog.flatMap(f=>[...trailerOptions(f.id),...externalTrailerOptions(f)].filter(t=>t.language==='ru').map(t=>({...t,film:f.id})));
 assert.equal(new Set(localized.map(t=>t.film)).size,83);
 assert.equal(new Set(localized.map(t=>t.id||t.url)).size,localized.length);
 for(const t of localized){
  if(t.id){
   assert.match(t.id,/^[\w-]{11}$/);
   assert.notEqual(t.id,trailers[t.film]);
  }else if(t.film==='93860')assert.equal(t.url,'https://www.ivi.tv/watch/moj-ii-partner-strannaya-lyubov/trailers');
  else if(t.provider==='Иви')assert.match(t.url,/^https:\/\/www\.ivi\.tv\/watch\/[\w-]+\/trailers\/\d+(?:\?serieId=\d+)?$/);
  else if(t.provider==='Кинопоиск')assert.match(t.url,/^https:\/\/(?:www\.kinopoisk\.ru\/film\/\d+\/video\/\d+\/|hd\.kinopoisk\.ru\/film\/[a-f0-9]{32})$/);
  else if(t.provider==='Telegram')assert.equal(t.url,'https://t.me/dorama_chinese/73');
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

test('recent titles keep the original and identify the kind of Russian translation',()=>{
 const expected=[
  ['18630','FDmU_lRxmH8','kS68nmdtei8','Фан-трейлер с русскими титрами'],
  ['206764','BafpvTJJOIk','jquD7Oby9OE','Трейлер · русский автодубляж'],
  ['62357','MxeXECe2t-c','1ataEyI_FsA','Трейлер с русскими субтитрами'],
  ['42756','eXMjTXL2Vks','9lxrO5J1bEM','Русский тизер']
 ];
 for(const [film,original,id,label] of expected){
  assert.deepEqual(trailerOptions(film),[
   {language:'original',label:film==='18630'?'Тизер':'Трейлер',id:original},
   {language:'ru',label,id}
  ]);
 }
 assert.deepEqual(externalTrailerOptions('18630'),[]);
 assert.ok(watchLinks['18630'].some(x=>x.label==='Wink'&&x.playable===false));
 assert.deepEqual(trailerOptions('91455'),[{language:'ru',label:'Русский трейлер',id:'ZUb9m3PfqQg'}]);
 assert.deepEqual(externalTrailerOptions('91455'),[{language:'original',provider:'YouTube · SBS Catch',url:'https://www.youtube.com/watch?v=659jQXJUZnc',label:'Оригинальный тизер'}]);
 assert.equal(trailerForFilm('75589'),'gTE5QRkjcss');
 assert.deepEqual(externalTrailerOptions('75589'),[{language:'ru',provider:'Telegram',url:'https://t.me/dorama_chinese/73',label:'Трейлер с русскими субтитрами'}]);
});

test('Crash Course uses the Netflix official original trailer and does not invent Russian localization',()=>{assert.equal(trailers['64231'],'M0roNIisQ5w');assert.deepEqual(externalTrailerOptions('64231'),[]);});
