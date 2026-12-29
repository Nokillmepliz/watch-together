import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from '../catalog.js';
import {extraStills} from '../gallery-frames.js';

function imageId(url){
  if(url.startsWith('https://static.tvmaze.com/'))return url.replace(/\/(medium_landscape|original_untouched)\//,'/');
  if(url.startsWith('https://image.tmdb.org/'))return url.replace(/\/(w\d+|original)\//,'/');
  return url;
}

test('each additional gallery belongs to its card and follows the original five',()=>{
  assert.deepEqual(Object.keys(extraStills).sort(),catalog.map(f=>f.id).sort());
  const shorterGalleries={'80048':10,'93860':11,'9333713':14,'9801604':13,'1138111':8};
  for(const film of catalog){
    const added=extraStills[film.id];
    assert.equal(film.stills.length,shorterGalleries[film.id]??15,film.title);
    if(film.id==='80048'){
      assert.equal(added.length,0);
      assert.equal(film.stills.length,10);
      assert.equal(new Set(film.stills.map(x=>x.full)).size,10);
      for(const shot of film.stills){assert.ok(shot.sourceLabel==='TMDB · Plex');assert.equal(shot.sourceUrl,'https://watch.plex.tv/show/mr-plankton-1/season/1');assert.equal(shot.full,shot.url.replace('/w300/','/original/'));assert.equal(shot.nativeWidth,1920);assert.equal(shot.nativeHeight,1080);}
      assert.deepEqual(film.stills.map(x=>x.full),film.imageSources.stills);
      continue;
    }
    assert.deepEqual(film.stills.slice(5),added,film.title);
    assert.equal(new Set(film.stills.map(s=>s.full)).size,film.stills.length,film.title);
    const used=new Set([
      ...film.imageSources.stills,
      ...film.stills.slice(0,5).flatMap(s=>[s.full,...(s.fallbacks||[]).map(r=>r.full)])
    ].filter(x=>typeof x==='string').map(imageId));
    for(const shot of added){
      assert.ok(!used.has(imageId(shot.full)),film.title+' '+shot.full);
      used.add(imageId(shot.full));
      for(const item of [shot,...(shot.fallbacks||[])]){
        for(const url of [item.url,item.full,item.sourceUrl])assert.equal(new URL(url).protocol,'https:');
        assert.ok(item.caption.trim()&&item.sourceLabel.trim(),film.title);
        if(item.uhd)assert.ok(item.nativeWidth>=3840&&item.nativeHeight>=2160&&item.uhd===item.full);
        if(!item.fallbacks)assert.ok(item.nativeWidth>0&&item.nativeHeight>0,film.title);
      }
    }
  }
});

test('each TMDB retry uses the very same image and episode caption',()=>{
  for(const still of Object.values(extraStills).flat()){
    if(!still.full.startsWith('https://image.tmdb.org/'))continue;
    assert.equal(still.fallbacks.length,1);
    const [backup]=still.fallbacks;
    assert.equal(backup.caption,still.caption);
    const url=new URL(backup.full);
    assert.equal(url.host,'images.plex.tv');
    assert.equal(url.searchParams.get('url'),still.full);
    assert.ok(still.sourceUrl.startsWith(backup.sourceUrl+'/episode/'));
  }
});
