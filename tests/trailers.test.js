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
test('only official provider URLs, in agreed order',()=>{
 const providers=['Кинопоиск','Okko','Иви','Wink'];
 const domains=['www.kinopoisk.ru','okko.tv','www.ivi.tv','wink.ru'];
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

test("unavailable and information-only providers are hidden",()=>{
 assert.deepEqual(confirmedWatchLinks("62357"),[]);
 assert.deepEqual(confirmedWatchLinks("86298").map(x=>x.label),["Wink"]);
 watchLinks["62357"].push({label:"Кинопоиск",url:"https://www.kinopoisk.ru/series/4934994/",playable:false});
 try{assert.deepEqual(confirmedWatchLinks("62357"),[])}finally{watchLinks["62357"].pop()}
});
