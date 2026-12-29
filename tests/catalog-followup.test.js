import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {catalog as publishedCatalog} from '../catalog.js';
import {trailers} from '../trailers.js';
import {confirmedWatchLinks} from '../watch-links-expanded.js';
// These regressions check the exact files and dimensions of the original five.
// The complete gallery is covered by gallery-frames.test.js.
const catalog=publishedCatalog.map(f=>({...f,stills:f.stills.slice(0,5)}));
test('identified import titles are complete without duplicate IDs',()=>{
 for(const [id,year,video] of [['52863',2021,'zQCOdcBAWtU'],['2826',2013,'bq757vTgsJA']]){
  const matching=catalog.filter(f=>f.id===id);
  assert.equal(matching.length,1);
  const film=matching[0];assert.equal(film.year,year);
  assert.equal(film.episodes,16);assert.equal(film.stills.length,5);
  assert.ok(film.stills.every(s=>s.nativeWidth>=1920));
  for(const asset of [film.poster,film.backdrop,...film.stills.map(s=>s.full)]){
   assert.ok(existsSync(new URL('../'+asset.replace(/^\.\//,''),import.meta.url)));
  }
  assert.equal(trailers[id],video);
  assert.deepEqual(confirmedWatchLinks(id).map(x=>x.label),['Okko','Иви','Wink']);
 }
});

test('Seobok has five real gallery entries and local full-frame fallbacks',()=>{
 const f=catalog.find(f=>f.id==='9586047');
 assert.equal(f.stills.length,5);
 assert.equal(f.stillsSource,'TMDB');
 assert.equal(f.stills.filter(s=>s.nativeWidth===3840).length,2);
 assert.equal(new Set(f.stills.map(s=>s.large)).size,5);
 for(const s of f.stills){
  assert.ok(s.nativeWidth>=1920);
  assert.ok(existsSync(new URL('../'+s.full.replace(/^\.\//,''),import.meta.url)));
  assert.equal(s.sourceLabel,'TMDB');
 }
});

test('follow-up galleries use real distinct scenes, with local fallback files',()=>{
 const counts={'9735168':5,'9530254':5,'9492008':5,'9435366':5,'9437109':5,'91057001':5,'91269208':5,'942190':5,'77943':5,'9801604':5};
 for(const [id,count] of Object.entries(counts)){
  const f=catalog.find(f=>f.id===id);
  assert.equal(f.stills.length,count,f.title);
  assert.equal(new Set(f.stills.map(s=>s.large||s.full)).size,count);
  for(const s of f.stills){assert.ok(s.nativeWidth>0);assert.ok(existsSync(new URL('../'+s.full.replace(/^\.\//,''),import.meta.url)))}
 }
 assert.equal(catalog.length,152);
 for(const f of catalog){
  if(f.id==='80048'){assert.equal(f.stills.length,5);assert.ok(f.galleryAlternativeLink.url.startsWith('https://www.netflix.com/'));assert.equal(new URL(f.backdrop).hostname,'image.tmdb.org');assert.ok(existsSync(new URL('../'+f.backdropFallbacks[0].url,import.meta.url)));continue;}
  assert.equal(f.stills.length,5,f.title);
  if(f.id==='93860') {assert.equal(new URL(f.backdrop).hostname,'static.wixstatic.com');} else if(f.id==='86342') {
   assert.equal(new URL(f.backdrop).hostname,'1.vikiplatform.com');
  } else if(['206764','9615173','71197','91455','46570','18630','64231','91309'].includes(f.id)) {
   assert.equal(new URL(f.backdrop).hostname,'image.tmdb.org');
  } else assert.ok(f.backdrop.startsWith('./assets/') && existsSync(new URL('../'+f.backdrop,import.meta.url)),f.title);
  assert.equal(new Set(f.stills.map(s=>s.full)).size,5,f.title);
  for(const s of f.stills){
   for(const asset of [s.url,s.full,s.large,s.uhd].filter(url=>url?.startsWith('./assets/'))){
    assert.ok(existsSync(new URL('../'+asset,import.meta.url)),asset);
   }
  }
 }
 assert.ok(catalog.find(f=>f.id==='9333713').stills.every(s=>s.nativeWidth>=3840 && s.uhd?.endsWith('-uhd.webp')));
});

 test('first shared wish has a complete verified catalogue entry',()=>{
 const matches=catalog.filter(f=>f.id==='1138111');assert.equal(matches.length,1);const f=matches[0];assert.equal(f.title,'Салон красоты в Сеуле');assert.equal(f.year,2023);assert.equal(f.runtime,88);assert.equal(f.stills.length,5);assert.equal(new Set(f.stills.map(s=>s.large)).size,5);assert.ok(f.trailerPage.startsWith('https://cine21.com/'));for(const a of [f.poster,f.backdrop,...f.stills.flatMap(s=>[s.url,s.full])])assert.ok(existsSync(new URL('../'+a.replace(/^\.\//,''),import.meta.url)));
 });
test('confirmed Filter wish has five distinct UHD episode stills',()=>{
 const f=catalog.find(f=>f.id==='75589');assert.ok(f);assert.equal(f.title,'Фильтр');assert.equal(f.year,2025);assert.equal(f.episodes,32);assert.equal(f.stills.length,5);
 assert.equal(new Set(f.stills.map(s=>s.large)).size,5);
 for(const s of f.stills){assert.equal(s.nativeWidth,3840);assert.equal(s.nativeHeight,2160);for(const path of [s.url,s.full])assert.ok(existsSync(new URL('../'+path.replace(/^\.\//,''),import.meta.url)))}
});

test('two distinct titles added from a single wish have complete native galleries',()=>{
 for(const [id,title,episodes,video,provider,height] of [['89784','Менеджер Ким',10,'k5IDEniQNEk','Netflix',1080],['89480','Несомненно твой',12,'vzKMSVmNn_Y','Viki',818]]){
  const matches=catalog.filter(f=>f.id===id);assert.equal(matches.length,1);const f=matches[0];assert.equal(f.title,title);assert.equal(f.episodes,episodes);assert.equal(f.year,2026);assert.equal(f.stills.length,5);assert.equal(new Set(f.stills.map(s=>s.large)).size,5);
  assert.ok(f.stills.every(s=>s.nativeWidth===1920&&s.nativeHeight===height));assert.equal(trailers[id],video);assert.deepEqual(confirmedWatchLinks(id).map(x=>x.label),[provider]);
  for(const a of [f.poster,f.backdrop,...f.stills.flatMap(s=>[s.url,s.full])])assert.ok(existsSync(new URL('../'+a.replace(/^\.\//,''),import.meta.url)));
 }
});

test('Good Partner seasons retain independent IDs and verified source-hosted second-season galleries',()=>{
 const first=catalog.find(f=>f.id==='78050'),second=catalog.find(f=>f.id==='206764');
 assert.equal(first.title,'Хороший партнёр');assert.equal(first.episodes,16);assert.equal(first.year,2024);
 assert.equal(second.title,'Хороший партнёр 2');assert.equal(second.episodes,16);assert.equal(second.year,2026);
 assert.equal(second.source,'https://www.tvmaze.com/seasons/206764/good-partner-season-2');
 assert.equal(second.poster,'https://img.sbs.co.kr/newsnet/etv/upload/2026/10/30/30001096783_1280.jpg');
 assert.equal(second.backdrop,'https://image.tmdb.org/t/p/original/eZzIiwtlkuw9a4BhqzXEN9QAx1d.jpg');assert.equal(second.backdropUhd,undefined);assert.equal(second.backdropFallbacks[0].url,'https://1.vikiplatform.com/c/41620c/c3bca3907b.jpg?x=b&s=960x540&e=t&q=g');assert.equal(second.backdropFallbacks[0].large,'https://1.vikiplatform.com/c/41620c/c3bca3907b.jpg?x=b&s=1600x900&e=t&q=g');
 const photos=second.stills.map(s=>s.full);
 assert.deepEqual(photos,[
  'https://1.vikiplatform.com/v/1274160v/d82ccb6fd1.jpg',
  'https://1.vikiplatform.com/v/1274161v/566caa4a86.jpg',
  'https://1.vikiplatform.com/v/1274162v/26f375ea8e.jpg',
  'https://1.vikiplatform.com/videos/1274163v/1274163v_0ac2e6_2611281231_1.jpg',
  'https://1.vikiplatform.com/v/1274164v/b10038a9aa.jpg'
 ]);
 assert.ok(second.stills.every(s=>s.nativeWidth===1920&&s.nativeHeight===1080&&s.sourceLabel==='Viki'));
 assert.equal(trailers[second.id],'BafpvTJJOIk');assert.deepEqual(confirmedWatchLinks(second.id).map(x=>[x.label,x.season]),[['Viki',2]]);
});

test('The Witch sequel is separate from the 2018 film and uses verified remote image originals',()=>{
 const first=catalog.find(f=>f.id==='9530254'),second=catalog.find(f=>f.id==='9615173');
 assert.equal(first.title,'Ведьма');assert.equal(first.year,2018);assert.equal(first.runtime,125);
 assert.equal(second.title,'Эксперимент «Ведьма»');assert.equal(second.year,2022);assert.equal(second.runtime,137);assert.equal(second.type,'Фильм');assert.equal(second.episodes,1);
 assert.equal(second.source,'https://www.koreanfilm.or.kr/eng/films/index/filmsView.jsp?movieCd=20224882');
 assert.equal(second.imageSources.posterOriginalWidth,2000);assert.equal(second.imageSources.posterOriginalHeight,2860);assert.equal(new URL(second.poster).hostname,'img.its-new.co.kr');assert.equal(second.poster,second.imageSources.poster);
 assert.equal(second.imageSources.backdropOriginalWidth,3840);assert.equal(second.imageSources.backdropOriginalHeight,2160);
 assert.deepEqual(second.stills.map(s=>[s.nativeWidth,s.nativeHeight]),[[3840,2160],[3840,2160],[2741,1542],[2000,1125],[2000,1125]]);
 for(const s of second.stills){assert.match(s.url,/^https:\/\/image\.tmdb\.org\/t\/p\/w300\//);assert.match(s.full,/^https:\/\/image\.tmdb\.org\/t\/p\/original\//)}
 assert.equal(trailers[second.id],'0zjDQe4LnAA');assert.deepEqual(confirmedWatchLinks(second.id).map(x=>x.label),['Wink','KION']);
});

test('The Tale of Rose is a distinct 38-episode TVmaze series with five distinct native 4K gallery images',()=>{
 const matches=catalog.filter(f=>f.id==='71197');assert.equal(matches.length,1);const f=matches[0];
 assert.equal(f.title,'История розы');assert.equal(f.year,2024);assert.equal(f.country,'Китай');assert.equal(f.runtime,45);assert.equal(f.episodes,38);
 assert.equal(f.source,'https://www.tvmaze.com/shows/71197/full-bloom');
 assert.equal(f.imageSources.posterOriginalWidth,2000);assert.equal(f.imageSources.posterOriginalHeight,3000);
 assert.equal(new URL(f.poster).hostname,'1.vikiplatform.com');
 assert.equal(f.imageSources.backdropOriginalWidth,3840);assert.equal(f.imageSources.backdropOriginalHeight,2160);
 assert.equal(f.stills.length,5);assert.equal(new Set(f.stills.map(s=>s.full)).size,5);
 for(const s of f.stills){assert.equal(s.nativeWidth,3840);assert.equal(s.nativeHeight,2160);assert.equal(s.uhd,s.full);assert.ok(s.url.startsWith('https://image.tmdb.org/t/p/w300/'));assert.ok(s.full.startsWith('https://image.tmdb.org/t/p/original/'))}
 assert.equal(trailers[f.id],'-K1_LdBISgE');assert.deepEqual(confirmedWatchLinks(f.id).map(x=>x.label),['Okko','WeTV','Viki']);
});

test('Nine to Six: exact verified TVmaze identity, two native UHD scenes, three distinct episode images, no local copies',()=>{
 const matches=catalog.filter(f=>f.id==='91455');assert.equal(matches.length,1);const f=matches[0];
 assert.equal(f.title,'С девяти до шести');assert.equal(f.year,2026);assert.equal(f.country,'Южная Корея');assert.equal(f.episodes,12);assert.equal(f.runtime,61);
 assert.equal(f.source,'https://www.tvmaze.com/shows/91455/nine-to-six');assert.equal(f.castSource,'https://programs.sbs.co.kr/drama/ninetosix/cast/90786');assert.equal(f.castRoles.length,10);
 assert.equal(f.imageSources.posterOriginalWidth,1400);assert.equal(f.imageSources.posterOriginalHeight,2000);assert.equal(new URL(f.poster).hostname,'img.sbs.co.kr');
 assert.equal(f.imageSources.backdropOriginalWidth,3840);assert.equal(f.imageSources.backdropOriginalHeight,2160);
 assert.equal(f.stills.length,5);assert.equal(new Set(f.stills.map(x=>x.full)).size,5);
 assert.equal(f.stills.filter(x=>x.nativeWidth===3840&&x.nativeHeight===2160&&x.uhd===x.full).length,2);
 assert.equal(f.stills.filter(x=>x.nativeWidth===1920&&x.nativeHeight===1040).length,3);
 assert.deepEqual(confirmedWatchLinks(f.id).map(x=>x.label),['Prime Video']);
});

test('Dear X has independent TVmaze identity and five distinct real BIFF press stills',()=>{
 const matches=catalog.filter(f=>f.id==='86342');assert.equal(matches.length,1);const f=matches[0];
 assert.equal(f.title,'Дорогой Икс');assert.equal(f.year,2025);assert.equal(f.country,'Южная Корея');assert.equal(f.runtime,64);assert.equal(f.episodes,12);
 assert.equal(f.source,'https://www.tvmaze.com/shows/86342/dear-x');
 assert.equal(f.imageSources.posterOriginalWidth,2000);assert.equal(f.imageSources.posterOriginalHeight,3000);
 assert.equal(f.imageSources.backdropOriginalWidth,3840);assert.equal(f.imageSources.backdropOriginalHeight,2160);
 assert.equal(f.stills.length,5);assert.equal(new Set(f.stills.map(s=>s.full)).size,5);
 for(const s of f.stills){assert.equal(s.nativeWidth,2000);assert.equal(s.nativeHeight,1333);assert.equal(s.sourceLabel,'BIFF');assert.ok(s.full.startsWith('https://www.biff.kr/9611_DATA/FILM_PHOTO/'));assert.equal(s.url,s.full);assert.ok(!s.uhd)}
 assert.equal(trailers[f.id],'62WcqUVFxS8');assert.deepEqual(confirmedWatchLinks(f.id).map(x=>x.label),['Movix','Viki']);
});

test('Sweet Home is one complete 26-episode series with actual scenes from all three seasons',()=>{
 const matches=catalog.filter(f=>f.id==='46570');assert.equal(matches.length,1);const f=matches[0];
 assert.equal(f.title,'Милый дом');assert.equal(f.year,'2020–2024');assert.equal(f.episodes,26);assert.equal(f.runtime,58);
 for(const season of ['сезон 1 — 10 серий (2020)','сезон 2 — 8 серий (2023)','сезон 3 — 8 серий (2024)']) assert.ok(f.description.includes(season));
 assert.equal(f.imageSources.posterOriginalWidth,2000);assert.equal(f.imageSources.posterOriginalHeight,3000);
 assert.equal(new URL(f.poster).hostname,'static.tvmaze.com');assert.equal(f.poster,f.imageSources.poster);
 assert.equal(f.imageSources.backdropOriginalWidth,2048);assert.equal(f.imageSources.backdropOriginalHeight,1152);
 assert.equal(f.stills.length,5);assert.equal(new Set(f.stills.map(s=>s.full)).size,5);
 for(const s of f.stills){assert.equal(s.nativeWidth,1920);assert.equal(s.nativeHeight,1080);assert.match(s.full,/^https:\/\/static\.tvmaze\.com\//);assert.ok(!s.uhd)}
 assert.equal(trailers[f.id],'7rI56NmD33Y');assert.deepEqual(confirmedWatchLinks(f.id).map(x=>x.label),['Netflix']);
});

test('Scarlet Heart is the Korean 2016 series, not the Chinese original, with five separate native UHD images',()=>{
 const rows=catalog.filter(f=>f.id==='18630');assert.equal(rows.length,1);const f=rows[0];
 assert.equal(f.title,'Алое сердце');assert.equal(f.year,2016);assert.equal(f.country,'Южная Корея');assert.equal(f.episodes,20);assert.equal(f.runtime,60);
 assert.match(f.original,/달의 연인 - 보보경심 려/);assert.equal(f.castRoles.length,10);
 assert.equal(f.stills.length,5);assert.equal(new Set(f.stills.map(x=>x.full)).size,5);assert.ok(f.stills.every(x=>x.nativeWidth===3840&&x.nativeHeight===2160&&x.uhd===x.full&&new URL(x.url).hostname==='image.tmdb.org'));
 assert.equal(trailers[f.id],'FDmU_lRxmH8');assert.deepEqual(confirmedWatchLinks(f.id).map(x=>x.label),['Viki','SBS']);
});

test('Crash Course in Romance has one exact 16-episode catalogue card and five distinct native scenes',()=>{
 const matches=catalog.filter(f=>f.id==='64231');assert.equal(matches.length,1);const f=matches[0];
 assert.equal(f.title,'Скандал одного дня');assert.equal(f.year,2023);assert.equal(f.episodes,16);assert.equal(f.runtime,73);
 assert.equal(f.imageSources.posterOriginalWidth,1653);assert.equal(f.imageSources.posterOriginalHeight,2362);assert.equal(new URL(f.poster).hostname,'poc-cf-image.cjenm.com');
 assert.equal(f.imageSources.backdropOriginalWidth,3840);assert.equal(f.imageSources.backdropOriginalHeight,2160);
 assert.equal(f.stills.length,5);assert.equal(new Set(f.stills.map(s=>s.full)).size,5);
 assert.deepEqual(f.stills.map(s=>[s.nativeWidth,s.nativeHeight]),[[3840,2160],[3392,1908],[1920,1080],[1920,1080],[1920,1080]]);
 for(const s of f.stills){assert.match(s.full,/^https:\/\/image\.tmdb\.org\//)}
 assert.equal(trailers[f.id],'M0roNIisQ5w');assert.deepEqual(confirmedWatchLinks(f.id).map(x=>x.label),['Netflix']);
});

test('reported source-hosted posters retain verified distinct alternatives',()=>{
 assert.deepEqual(catalog.filter(f=>f.posterFallback).map(f=>f.id).sort(),['46570','80048','91309','9615173']);
 for(const f of catalog.filter(f=>f.posterFallback&&f.id!=='91309'&&f.id!=='80048')){assert.notEqual(new URL(f.poster).hostname,new URL(f.posterFallback).hostname);assert.match(f.posterFallback,/^https:\/\/image\.tmdb\.org\/t\/p\/w500\//);assert.match(f.imageSources.posterFallback,/^https:\/\/image\.tmdb\.org\/t\/p\/original\//)}
});
