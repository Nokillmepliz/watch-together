import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from '../catalog.js';
import {trailers,trailerUrl,trailerEmbed} from '../trailers.js';
import {watchLinks,confirmedWatchLinks} from '../watch-links.js';
test('every film has its own official, verified embed ID',()=>{
 assert.equal(Object.keys(trailers).length,catalog.length);
 assert.equal(new Set(Object.values(trailers)).size,catalog.length);
 for(const {id} of catalog){
  const video=trailers[id];assert.match(video,/^[\w-]{11}$/);
  const u=new URL(trailerEmbed(video));assert.equal(u.origin,'https://www.youtube.com');
  assert.equal(u.pathname,'/embed/'+video);assert.equal(u.searchParams.get('autoplay'),'1');
  assert.equal(new URL(trailerUrl(video)).searchParams.get('v'),video);
 }
 for(const bad of [null,'','../evil','<script>','https://x.com','x'.repeat(12)])assert.equal(trailerEmbed(bad),'');
});
test('only approved provider URLs, in agreed order',()=>{
 const providers=['Кинопоиск','Okko','Иви','Wink','DoramaLand'];
 const domains=['www.kinopoisk.ru','okko.tv','www.ivi.tv','wink.ru','doramaland.studio'];
 for(const {id} of catalog){
  assert.ok(Array.isArray(watchLinks[id]));
  let prior=-1;
  for(const x of watchLinks[id]){
   const position=providers.indexOf(x.label);assert.ok(position>prior);prior=position;
   const u=new URL(x.url);assert.equal(u.protocol,'https:');
   assert.ok(u.hostname===domains[position]||u.hostname===domains[position].replace(/^www\./,'')|| (position===0&&u.hostname==='hd.kinopoisk.ru'));
   assert.equal(x.playable,true);
  }
 }
});

test('DoramaLand links directly to The Glory and appears only on its card',()=>{
 const links=catalog.flatMap(({id})=>confirmedWatchLinks(id).filter(x=>x.label==='DoramaLand').map(x=>[id,x.url]));
 assert.deepEqual(links,[['65502','https://doramaland.studio/slava_25']]);
});

test("unavailable and information-only providers are hidden",()=>{
 assert.deepEqual(confirmedWatchLinks("62357"),[]);
 assert.deepEqual(confirmedWatchLinks("86298").map(x=>x.label),["Кинопоиск","Wink"]);
 watchLinks["62357"].push({label:"Кинопоиск",url:"https://www.kinopoisk.ru/series/4934994/",playable:false});
 try{assert.deepEqual(confirmedWatchLinks("62357"),[])}finally{watchLinks["62357"].pop()}
});

test("restored direct cinema pages, not generic title catalog",()=>{
 const expected={"16150":"4d1d066e92763bdf83eae483120b2adf","36183":"4905ddf8d582025d82b21435f101729c","42529":"486f23a90659d67d95f29ea7d73e0ab9","9440":"4718d68d065202b0a958933989a6e4e6"};
 for(const [id,hash] of Object.entries(expected)){
  assert.equal(confirmedWatchLinks(id)[0].url,"https://hd.kinopoisk.ru/film/"+hash);
 }
 assert.deepEqual(confirmedWatchLinks("7269").map(x=>x.label),["Okko","Wink"]);
});
