import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from '../catalog.js';
import {newCatalog} from '../catalog-added.js';
import {cardDetails} from '../catalog-details.js';
import {showParticipants} from '../participant-data.js';
import {createState,filterCatalog} from '../model.js';
import {partEpisodeLabel} from '../series-parts.js';
import {actorCastByFilm,pilotActors} from '../actor-data.js';
import {favoriteActorForCastName,favoriteActorsForFilm} from '../actor-favorites.js';

const byId=new Map(catalog.map(f=>[f.id,f]));
const state=createState();
const matches=(id,query)=>filterCatalog(catalog,state,{query}).some(f=>f.id===id);

test('descriptions, additional credits and runtime belong to existing films and have sources',()=>{
  let descriptions=0,expanded=0,credits=0;
  for(const [id,d] of Object.entries(cardDetails)){
    const film=byId.get(id);
    assert.ok(film,id);
    if(d.description){
      assert.equal(film.description,d.description);
      assert.ok(film.description.length>=180,id);
      assert.equal(new URL(d.descriptionSource).protocol,'https:');
      descriptions++;
    }
    if(d.additionalCast){
      assert.equal(film.cast.length,2+d.additionalCast.length,id);
      assert.equal(new URL(d.additionalCastSource).protocol,'https:');
      for(const name of d.additionalCast)assert.ok(film.castAliases.includes(name),name);
      credits+=d.additionalCast.length;
      expanded++;
    }
  }
  assert.deepEqual([descriptions,expanded,credits],[28,12,36]);
  assert.equal(byId.get('84279').runtime,25);
  assert.equal(new URL(cardDetails['84279'].runtimeSource).protocol,'https:');
});

test('cast names are readable in Russian, unique per card and searchable by old spelling',()=>{
  assert.deepEqual(newCatalog.find(f=>f.id==='79124').cast,['Gong Yoo','Seo Hyun Jin']);
  for(const film of catalog){
    assert.ok(film.cast.length>=3,film.title);
    assert.equal(new Set(film.cast).size,film.cast.length,film.title);
    for(const name of film.cast)assert.match(name,/[А-Яа-яЁё]/u,film.title);
    for(const query of [...film.cast,...film.castAliases]){
      assert.equal(filterCatalog([film],state,{query}).length,1,film.title+' — '+query);
    }
  }
  for(const [id,queries] of [
    ['79124',['Кон Ю','Gong Yoo','Чон Юн Ха','Jung Yun Ha']],
    ['206764',['Чан На Ра','Jang Na Ra','Ким Хе Юн']],
    ['89805',['Син Хе Сон','Shin Hye Sun','Пак Бо Ген','Пак Бо Гён']],
    ['71818',['Лю Юйнин','Liu Yu Ning','Сюань Лу']],
    ['66547',['Хон Бом Сок','Hong Beom-seok','Амоти','Amotti']],
    ['42966',['Джули Эндрюс','Julie Andrews']],
    ['61812',['Со Е Джи','Seo Ye Ji']]
  ])for(const query of queries)assert.ok(matches(id,query),query);
  assert.ok(matches('79124','2024 Кон Ю'));
  assert.ok(matches('64231','О Ый Сик'));
  assert.ok(!matches('64231','Чан На Ра'));
  assert.ok(!matches('58349','Ли Мин Хо'));
  assert.ok(!matches('66547','Пак Ын Бин'));
  assert.ok(!matches('29783','Пак Ын Бин'));
});

test('show participants retain seasons, order, original search names and source links',()=>{
  for(const [id,roster] of Object.entries(showParticipants)){
    const film=byId.get(id);
    assert.deepEqual(film.castAliases,roster.cast);
    const names=new Map(film.castAliases.map((n,i)=>[n,film.cast[i]]));
    assert.deepEqual(film.participantGroups,roster.groups.map(g=>({...g,names:g.names.map(n=>names.get(n))})));
  }
});

test('only Eve has profiles and favourites still match the translated film credits',()=>{
  assert.deepEqual(Object.keys(actorCastByFilm),['61812']);
  assert.deepEqual(byId.get('61812').cast,actorCastByFilm['61812'].map(id=>pilotActors.find(a=>a.id===id).name));
  const other=byId.get('48104');
  const favorites=favoriteActorsForFilm(other,pilotActors,['81987']);
  assert.equal(favoriteActorForCastName(other.cast.find(n=>n==='Со Е Джи'),favorites)?.id,'81987');
});

test('episode labels distinguish units, teens and compound counts',()=>{
  for(const [n,word] of [[1,'серия'],[2,'серии'],[4,'серии'],[5,'серий'],[11,'серий'],[12,'серий'],[14,'серий'],[21,'серия'],[24,'серии'],[32,'серии'],[73,'серии'],[81,'серия'],[111,'серий']]){
    assert.equal(partEpisodeLabel(n),n+' '+word);
  }
});
