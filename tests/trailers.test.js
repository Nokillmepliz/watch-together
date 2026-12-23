import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from '../catalog.js';
import {watchLinks as originalWatchLinks} from '../watch-links.js';
import {trailers,trailerUrl,trailerEmbed} from '../trailers.js';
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
test('expanded official provider URLs follow the agreed four-service order',()=>{
 const providers=['Кинопоиск','Okko','Иви','Wink'];
 const domains=['www.kinopoisk.ru','okko.tv','www.ivi.tv','wink.ru'];
 for(const {id} of catalog.slice(17)){
  assert.ok(Array.isArray(watchLinks[id]));let prior=-1;
  for(const x of watchLinks[id]){
   const position=providers.indexOf(x.label);assert.ok(position>prior);prior=position;
   const u=new URL(x.url);assert.equal(u.protocol,'https:');
   assert.ok(u.hostname===domains[position]||u.hostname===domains[position].replace(/^www\./,'')||(position===0&&u.hostname==='hd.kinopoisk.ru'));
   assert.equal(x.playable,true);
  }
 }
});
test('existing owner-maintained provider entries are untouched by expansion',()=>{
 for(const {id} of catalog.slice(0,17))assert.deepEqual(watchLinks[id],originalWatchLinks[id]);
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
