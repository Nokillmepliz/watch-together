import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from '../catalog.js';
import {pilotActors,actorCastByFilm} from '../actor-data.js';
import {actorCreditInCatalog,actorWishKey,actorWishText,pendingActorWish,sortActorCredits} from '../actor-filmography.js';
import {replayDriveRows,DRIVE_HEADER} from '../drive-sync.js';
const ids=new Set(catalog.map(f=>f.id));
const time='2026-12-25T15:00:00Z';
const row=(id,actor,action)=>[id,actor,time,JSON.stringify(action)];

test('pilot only on Eve, verified film and TV credits, exact catalog identity and no duplicate credits',()=>{
 assert.deepEqual(Object.keys(actorCastByFilm),['61812']);
 assert.deepEqual(actorCastByFilm['61812'],['81987','107469','113858','84623']);
 assert.equal(pilotActors.length,4);
 assert.equal(pilotActors.reduce((s,a)=>s+a.credits.length,0),125);
 for(const a of pilotActors){
  assert.equal(new Set(a.credits.map(c=>c.key)).size,a.credits.length);
  assert.ok(a.credits.some(c=>c.kind==='movie')&&a.credits.some(c=>c.kind==='series'));
  assert.ok(a.credits.some(c=>actorCreditInCatalog(c,catalog)?.id==='61812'));
  for(const c of a.credits)assert.equal(actorWishKey(actorWishText(c,a.name)),c.key);
 }
 const seo=pilotActors[0], park=pilotActors[1];
 assert.equal(actorCreditInCatalog(seo.credits.find(c=>c.id==='48104'),catalog).id,'48104');
 assert.equal(actorCreditInCatalog(park.credits.find(c=>c.title==='SEOBOK'),catalog).id,'9586047');
 const future={id:'99999',title:'Different',original:'Different',year:2026,country:'Южная Корея',type:'Фильм',source:'https://example.test/xyz'};
 assert.equal(actorCreditInCatalog({id:'99999',provider:'tvmaze',title:'Different',year:2026,kind:'series'},[future]),null);
});
test('significance priorities and explicit rating order, unknown ratings last',()=>{
 const work=[{title:'Unknown',roleKind:'unknown',rating:null,year:2026},{title:'Guest',roleKind:'guest',rating:10,year:2025},{title:'Main 5',roleKind:'main',rating:5,year:2022},{title:'Main 8',roleKind:'main',rating:8,year:2023},{title:'Lead',roleKind:'lead',rating:null,year:2019}];
 assert.deepEqual(sortActorCredits(work).map(x=>x.title),['Lead','Main 8','Main 5','Unknown','Guest']);
 assert.deepEqual(sortActorCredits(work,'rating').map(x=>x.title),['Guest','Main 8','Main 5','Lead','Unknown']);
 assert.equal(sortActorCredits(work,'newest')[0].title,'Unknown');
});
test('same canonical one-click request deduplicates across authors, can retry after deletion',()=>{
 const c=pilotActors[0].credits.find(x=>x.id==='36185');const a=actorWishText(c,'Первый'),b=actorWishText(c,'Второй');
 const rows=[[...DRIVE_HEADER],row('j1','g_101',{type:'join',name:'One'}),row('j2','g_102',{type:'join',name:'Two'}),row('r1','g_101',{type:'wish',text:a}),row('r2','g_102',{type:'wish',text:b})];
 let result=replayDriveRows(rows,'g_102',ids);
 assert.equal(result.data.state.wishes.length,1);assert.ok(result.applied.has('r2'));
 assert.ok(pendingActorWish(result.data.state.wishes,c.key));
 rows.push(row('del','g_101',{type:'delete-wish',id:'r1'}),row('r3','g_102',{type:'wish',text:b}));
 result=replayDriveRows(rows,'g_102',ids);
 assert.equal(result.data.state.wishes.length,1);assert.equal(result.data.state.wishes[0].id,'r3');
 assert.equal(actorWishKey('Из фильмографии: Fake\nИсточник: https://tvmaze.com.evil.test/shows/123'),null);
});
test('five show participants are grouped by season and searchable without duplicate names',()=>{
 const expectations={'29783':[8,8,8,8,8],'58349':[45],'66547':[100,100],'64922':[11],'65269':[9,8]};
 for(const [id,count] of Object.entries(expectations)){
  const f=catalog.find(f=>f.id===id);assert.equal(f.type,'Шоу');
  assert.deepEqual(f.participantGroups.map(g=>g.names.length),count);
  assert.deepEqual(new Set(f.cast),new Set(f.participantGroups.flatMap(g=>g.names)));
  assert.equal(new Set(f.cast).size,f.cast.length);
  assert.ok(f.participantGroups.every(g=>g.sources.length&&g.sources.every(s=>s.startsWith('https://'))));
 }
 assert.equal(catalog.filter(f=>f.type==='Шоу'&&!f.cast.length).length,0);
});
