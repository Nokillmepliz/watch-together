import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from '../catalog.js';
import {pilotActors} from '../actor-data.js';
import {PILOT_FAVORITE_IDS,GUEST_FAVORITES_KEY,normalizeFavoriteIds,readGuestFavorites,writeGuestFavorites,setFavoriteId,cleanFavoriteAction,exactCreditKey,exactFilmKey,isAnthologyCredit,favoriteActorsForCredit,favoriteActorsForFilm,favoriteActorForCastName} from '../actor-favorites.js';
import {DRIVE_HEADER,replayDriveRows} from '../drive-sync.js';
const ids=new Set(catalog.map(f=>f.id)),time='2026-12-25T15:00:00Z';
const row=(id,actor,action)=>[id,actor,time,JSON.stringify(action)];
const action=(actorId,favorite)=>({type:'actor-favorite',actorId,favorite});
const seed=()=>[[...DRIVE_HEADER],row('j1','g_101',{type:'join',name:'One'}),row('j2','g_102',{type:'join',name:'Two'})];
const credit=(key)=>pilotActors.flatMap(a=>a.credits).find(c=>c.key===key);

test('guest actor favourites are a distinct validated local key, never a shared request',()=>{
 const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
 assert.deepEqual(readGuestFavorites(storage),[]);
 assert.ok(writeGuestFavorites(storage,['113858','81987','81987','999']));
 assert.deepEqual([...values.keys()],[GUEST_FAVORITES_KEY]);
 assert.deepEqual(readGuestFavorites(storage),['81987','113858']);
 assert.deepEqual(setFavoriteId(readGuestFavorites(storage),'81987',false),['113858']);
 values.set(GUEST_FAVORITES_KEY,'{broken');assert.deepEqual(readGuestFavorites(storage),[]);
 assert.equal(writeGuestFavorites({setItem(){throw Error('quota')}},['81987']),false);
 assert.deepEqual(normalizeFavoriteIds({81987:true}),[]);
 assert.equal(cleanFavoriteAction(action('123',true)),null);
 assert.equal(cleanFavoriteAction(action('81987','true')),null);
 assert.deepEqual(cleanFavoriteAction({...action('81987',true),user:'g_102'}),action('81987',true));
});
test('exact canonical work intersections, favourite list includes the viewed actor and does not infer a co-appearance by name',()=>{
 const names=key=>favoriteActorsForCredit(credit(key),pilotActors,PILOT_FAVORITE_IDS).map(a=>a.id);
 assert.deepEqual(names('tvmaze:61812'),PILOT_FAVORITE_IDS);
 assert.deepEqual(names('tvmaze:28689'),['81987','113858']);
 assert.deepEqual(names('tvmaze:28708'),['81987','107469','84623']);
 assert.ok(isAnthologyCredit(credit('tvmaze:28689')));assert.ok(isAnthologyCredit(credit('tvmaze:28708')));assert.ok(!isAnthologyCredit(credit('tvmaze:61812')));
 assert.deepEqual(favoriteActorsForCredit(credit('tvmaze:28708'),pilotActors,['107469','113858']).map(a=>a.id),['107469']);
 const unrelated={...credit('tvmaze:61812'),id:'99999',key:'tvmaze:99999',url:'https://www.tvmaze.com/shows/99999/eve'};
 assert.equal(exactCreditKey(unrelated),'tvmaze:99999');assert.deepEqual(favoriteActorsForCredit(unrelated,pilotActors,PILOT_FAVORITE_IDS),[]);
 assert.equal(exactCreditKey({...credit('tvmaze:61812'),url:'https://tvmaze.com.evil.test/shows/61812/eve'}),null);
 assert.equal(exactCreditKey({...credit('tvmaze:61812'),url:'https://www.tvmaze.com/shows/99999/eve'}),null);
});
test('ordinary detail badges are derived from exact provider source, never title-only or unrelated cast',()=>{
 const exact=catalog.find(f=>f.id==='61812'),unrelated={...exact,source:'https://example.test/61812',id:'61812'};
 assert.equal(exactFilmKey(exact),'tvmaze:61812');assert.deepEqual(favoriteActorsForFilm(exact,pilotActors,PILOT_FAVORITE_IDS).map(a=>a.id),PILOT_FAVORITE_IDS);
 assert.deepEqual(favoriteActorsForFilm(unrelated,pilotActors,PILOT_FAVORITE_IDS),[]);
 const seobok=catalog.find(f=>f.id==='9586047');
 assert.equal(exactFilmKey(seobok),'kofic:20183003');
 assert.deepEqual(favoriteActorsForFilm(seobok,pilotActors,PILOT_FAVORITE_IDS).map(a=>a.id),['107469']);
 const film=catalog.find(f=>f.id==='48104'),matches=favoriteActorsForFilm(film,pilotActors,['81987']);
 assert.equal(favoriteActorForCastName('Seo Ye Ji',matches)?.id,'81987');
 assert.equal(favoriteActorForCastName('Seo Ye Ji',[]),null);
 assert.deepEqual(favoriteActorsForFilm({...exact,type:'Шоу'},pilotActors,PILOT_FAVORITE_IDS),[]);
});
test('Drive replay isolates favourite actor lists, checks membership and exact action, deduplicates IDs and removes a favourite',()=>{
 const rows=seed();
 rows.push(row('f1','g_101',action('81987',true)),row('f2','g_102',action('107469',true)),row('f3','g_101',action('113858',true)),
  row('f1','g_101',action('81987',false)),row('f4','g_103',action('84623',true)),row('f5','g_102',action('9999',true)),
  row('f6','g_101',action('81987',false)),row('f7','g_102',{...action('84623',true),user:'g_101'}),row('f8','g_101',action('113858','true')));
 const one=replayDriveRows(rows,'g_101',ids),two=replayDriveRows(rows,'g_102',ids),outside=replayDriveRows(rows,'g_103',ids);
 assert.deepEqual(one.data.state.favoriteActorIds,['113858']);assert.deepEqual(two.data.state.favoriteActorIds,['107469','84623']);
 assert.deepEqual(outside.data.state.favoriteActorIds,[]);assert.equal(outside.data.user,null);
 assert.ok(one.applied.has('f2'));assert.ok(!one.applied.has('f4'));assert.ok(!one.applied.has('f5'));assert.ok(!one.applied.has('f8'));
 assert.ok(!JSON.stringify(one.data).includes('84623'));assert.ok(!JSON.stringify(two.data).includes('113858'));
 assert.deepEqual(replayDriveRows(seed(),'g_101',ids).data.state.favoriteActorIds,[]);
});

import {actorWishText,actorWishKey} from '../actor-filmography.js';
test('KOBIS canonical and single independently verified filmmaker alias retain exact wish and favorite identity',()=>{
 const a={key:'kofic:20254121',provider:'kofic',id:'20254121',kind:'movie',title:'Salmokji',url:'https://www.kobis.or.kr/kobis/business/mast/mvie/searchMovieDtl.do?code=20254121'};
 const b={key:'kofic:20208004',provider:'kofic',id:'20208004',kind:'movie',title:'Heart Attack',url:'https://www.filmmakers.co.kr/movie/20208004'};
 const c3={key:'kofic:20214686',provider:'kofic',id:'20214686',kind:'movie',title:'Parallel Novel',url:'https://www.filmmakers.co.kr/movies/en/20214686'};
 const extra=[['19970055','/movies/en/19970055'],['19960008','/movie/19960008'],['20251543','/movie/20251543'],['20090318','/movies/en/20090318'],['20256161','/movie/20256161'],['20020191','/movies/dispKobisView?movieCd=20020191'],['20162869','/movies/dispKobisView?movieCd=20162869'],['20010040','/movie/20010040'],['20081003','/movie/20081003'],['20110193','/movie/20110193']].map(([id,path])=>({key:'kofic:'+id,provider:'kofic',id,kind:'movie',title:'Verified work',url:'https://www.filmmakers.co.kr'+path}));
 extra.push({key:'kofic:20227410',provider:'kofic',id:'20227410',kind:'movie',title:'Dr. Cheon and the Lost Talisman',url:'https://www.cineq.co.kr/Movie/Info?MovieCode=20227410'});
 for(const c of [a,b,c3,...extra]){assert.equal(exactCreditKey(c),c.key);assert.equal(actorWishKey(actorWishText(c)),c.key)}
 assert.equal(exactCreditKey({...a,url:a.url.replace('www.kobis.or.kr','www.kobis.or.kr.bad.test')}),null);
 assert.equal(exactCreditKey({...b,url:b.url.replace('20208004','20208005')}),null);
 assert.equal(actorWishKey(actorWishText({...a,id:'99999',key:'kofic:99999'})),null);
});
