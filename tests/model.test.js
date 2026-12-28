import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from '../catalog.js';
import {createState,normalizeState,readState,saveState,setStatus,getStatus,addComment,addWish,removeOwn,filterCatalog,featuredCatalog,shuffleCatalog,pendingText,safeUrl,key} from '../model.js';
test('each profile has own watch status',()=>{const s=createState();setStatus(s,'62357','watched');assert.equal(getStatus(s,'62357'),'watched');s.profile='friend';assert.equal(getStatus(s,'62357'),'watching');assert.equal(getStatus(s,'62357','alex'),'watched');setStatus(s,'62357','none');assert.equal(getStatus(s,'62357'),'none')});
test('invalid status ignored',()=>{const s=createState();assert.equal(setStatus(s,'62357','garbage'),false);assert.equal(getStatus(s,'62357'),'want')});
test('shared comments retain author and only author may remove',()=>{const s=createState();assert.equal(addComment(s,'62357',' Привет ',true,'abc','2026-12-22'),true);s.profile='friend';const c=s.comments.find(x=>x.id==='abc');assert.deepEqual(c,{id:'abc',film:'62357',user:'alex',text:'Привет',time:'2026-12-22',spoiler:true});assert.equal(removeOwn(s,'comments','abc'),false);s.profile='alex';assert.equal(removeOwn(s,'comments','abc'),true)});
test('blank comment is rejected',()=>assert.equal(addComment(createState(),'62357','   ',false,'x'),false));
test('free form wishlist shared and pending export ignores handled',()=>{const s=createState();addWish(s,'  Сериал\nhttps://example.com  ','new','2026-12-22');s.profile='friend';assert.match(pendingText(s),/Алекс: Сериал\nhttps:\/\/example.com/);s.wishes.find(w=>w.id==='new').state='done';assert.doesNotMatch(pendingText(s),/Алекс: Сериал/);assert.equal(removeOwn(s,'wishes','new'),false)});
test('search combines name and profile filter; russian/english, actor, genre',()=>{const s=createState();assert.equal(filterCatalog(catalog,s,{query:'У Ён У',status:'want'}).length,1);assert.equal(filterCatalog(catalog,s,{query:'Hospital Playlist'}).length,1);assert.deepEqual(filterCatalog(catalog,s,{query:'Пак Ын Бин'}).map(f=>f.id).sort(),['62357','9615173']);assert.ok(filterCatalog(catalog,s,{genre:'Фэнтези'}).length>=2);assert.equal(filterCatalog(catalog,s,{status:'watched'}).length,1)});
test('normalization rejects corruption and unknown statuses',()=>{assert.equal(normalizeState(null).profile,'alex');const s=createState();s.status.alex['123']='garbage';assert.equal(normalizeState(s).status.alex['123'],undefined)});
test('save/read persistence',()=>{const m=new Map();const storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};const s=createState();addWish(s,'new','w','2026-12-22');assert.equal(saveState(storage,s),true);assert.equal(readState(storage).wishes[0].text,'new');m.set(key,'oops');assert.equal(readState(storage).wishes.length,1)});
test('only HTTPS external links accepted',()=>{assert.equal(safeUrl('javascript:alert(1)'),null);assert.equal(safeUrl('http://example.com'),null);assert.equal(safeUrl('https://example.com'),'https://example.com/')});

test('catalog preserves original 17 and has distinct titles, IDs and available stills',()=>{assert.ok(catalog.length>100);assert.equal(new Set(catalog.map(f=>f.id)).size,catalog.length);assert.equal(new Set(catalog.map(f=>f.title.toLowerCase())).size,catalog.length);catalog.forEach(f=>{assert.ok(f.poster);assert.ok(f.description);assert.ok(f.source);assert.ok(f.id==="80048"?f.stills.length===0&&f.galleryAlternativeLink?.url.startsWith("https://www.netflix.com/"):f.stills.length>=5&&f.stills.length<=15);assert.equal(new Set(f.stills.map(x=>x.url)).size,f.stills.length)})});
test('featured catalog prioritizes the current profile want list then unwatched',()=>{const s=createState();const films=featuredCatalog(catalog,s);assert.equal(films.length,5);assert.deepEqual(films.slice(0,2).map(f=>f.id),['62357','64111']);assert.ok(!films.some(f=>getStatus(s,f.id)==='watched'));catalog.slice(5,11).forEach(f=>setStatus(s,f.id,'want'));assert.ok(featuredCatalog(catalog,s).every(f=>getStatus(s,f.id)==='want'));s.profile='friend';assert.equal(featuredCatalog(catalog,s)[0].id,'42756');assert.equal(new Set(featuredCatalog(catalog,s).map(f=>f.id)).size,5);catalog.forEach(f=>setStatus(s,f.id,'watched'));assert.equal(featuredCatalog(catalog,s).length,0)});

import {formatCommentTime} from '../model.js';
test('comment timestamp displays local date and hour/minute',()=>{const d=new Date(2026,11,23,5,42);assert.match(formatCommentTime(d.toISOString()),/23\.12\.2026.*05:42/);assert.equal(formatCommentTime('bad'),'')});

import {avatarCropRect,moveAvatarCrop} from '../model.js';
test('avatar crop pans both axes, clamps edges and uses zoom without blank borders',()=>{
 const r=avatarCropRect(1200,800,1);assert.deepEqual([r.x,r.y,r.size],[200,0,800]);
 const zoom=avatarCropRect(1200,800,2);assert.deepEqual([zoom.x,zoom.y,zoom.size],[400,200,400]);
 const moved=moveAvatarCrop(1200,800,zoom,50,-50,200);assert.deepEqual([moved.x,moved.y],[300,300]);
 const edge=moveAvatarCrop(1200,800,moved,10000,-10000,200);assert.equal(edge.x,0);assert.equal(edge.y+edge.size,800);
 const tiny=avatarCropRect(500,500,3,0,1);assert.equal(tiny.x,0);assert.equal(tiny.y+tiny.size,500);
});

test('unwatched filter includes all incomplete statuses for current profile and composes with search',()=>{
 const s=createState();
 setStatus(s,'62357','want');setStatus(s,'42756','watched');setStatus(s,'64111','watching');setStatus(s,'33840','none');
 const result=filterCatalog(catalog,s,{status:'unwatched'});
 for(const id of ['62357','64111','33840'])assert.ok(result.some(f=>f.id===id));
 assert.ok(!result.some(f=>f.id==='42756'));
 assert.equal(result.length,catalog.length-1);
 assert.equal(filterCatalog(catalog,s,{status:'unwatched',query:'Hospital Playlist'}).length,1);
 const genre='Фэнтези';assert.deepEqual(filterCatalog(catalog,s,{status:'unwatched',genre}),result.filter(f=>f.genres.includes(genre)));
 s.profile='friend';
 const friends=filterCatalog(catalog,s,{status:'unwatched'});
 assert.ok(friends.some(f=>f.id==='42756'));assert.ok(!friends.some(f=>f.id==='33840'));
 assert.equal(setStatus(s,'33840','unwatched'),false);
});

test('unwatched sorts watching first then want then unmarked, stable within groups',()=>{
 const s=createState();
 const titles=catalog.slice(0,8);
 for(const f of titles)setStatus(s,f.id,'none');
 setStatus(s,titles[3].id,'watching');setStatus(s,titles[6].id,'watching');
 setStatus(s,titles[0].id,'want');setStatus(s,titles[5].id,'want');
 setStatus(s,titles[2].id,'watched');
 const ids=fs=>fs.map(f=>f.id);
 assert.deepEqual(ids(filterCatalog(titles,s,{status:'unwatched'})),ids([titles[3],titles[6],titles[0],titles[5],titles[1],titles[4],titles[7]]));
 assert.deepEqual(ids(filterCatalog(titles,s,{status:'all'})),ids(titles));
 assert.deepEqual(ids(filterCatalog(titles,s,{status:'want'})),ids([titles[0],titles[5]]));
 assert.deepEqual(ids(filterCatalog(titles,s,{status:'watching'})),ids([titles[3],titles[6]]));
 assert.deepEqual(ids(titles),ids(catalog.slice(0,8)));
});

import {getRating,setRating} from '../model.js';
test('ratings migrate old local saves, are independent, can be changed and reset',()=>{
 const old=createState();delete old.ratings;const s=normalizeState(old);
 assert.deepEqual(s.ratings,{alex:{},friend:{}});
 assert.equal(getRating(s,'62357'),0);assert.equal(setRating(s,'62357',8),true);
 assert.equal(getRating(s,'62357'),8);
 s.profile='friend';assert.equal(getRating(s,'62357'),0);assert.equal(setRating(s,'62357',9),true);
 assert.equal(getRating(s,'62357','alex'),8);assert.equal(getRating(s,'62357'),9);
 for(const bad of [-1,11,8.5,'8',null,NaN])assert.equal(setRating(s,'62357',bad),false);
 assert.equal(setRating(s,'__proto__',10),false);assert.equal(setRating(s,'62357',0),true);
 const saved=normalizeState(s);assert.equal(getRating(saved,'62357','friend'),0);assert.equal(getRating(saved,'62357','alex'),8);
 assert.deepEqual(saved.status,old.status);assert.deepEqual(saved.comments,old.comments);
});

import {averageRating,ratingLabel,formatAverageRating} from '../model.js';
test('circle rating counts only existing nonzero participant scores',()=>{const s=createState();assert.deepEqual(averageRating(s,'62357'),{count:0,average:null});setRating(s,'62357',8);assert.deepEqual(averageRating(s,'62357'),{count:1,average:8});s.profile='friend';setRating(s,'62357',9);assert.deepEqual(averageRating(s,'62357'),{count:2,average:8.5});assert.equal(formatAverageRating(8.5),'8,5');assert.equal(ratingLabel(1),'оценка');assert.equal(ratingLabel(2),'оценки');setRating(s,'62357',0);assert.deepEqual(averageRating(s,'62357'),{count:1,average:8});s.ratings.outsider={'62357':10};assert.deepEqual(averageRating(s,'62357'),{count:1,average:8});s.profile='alex';setRating(s,'62357',0);assert.deepEqual(averageRating(s,'62357'),{count:0,average:null})});
test('rating sort composes with existing filters, unrated last in both directions and ties stable',()=>{const s=createState(),films=catalog.slice(0,6);setRating(s,films[1].id,9);setRating(s,films[2].id,4);setRating(s,films[4].id,9);s.profile='friend';setRating(s,films[2].id,6);s.profile='alex';assert.deepEqual(filterCatalog(films,s,{sort:'rating-desc'}).map(x=>x.id),[films[1],films[4],films[2],films[0],films[3],films[5]].map(x=>x.id));assert.deepEqual(filterCatalog(films,s,{sort:'rating-asc'}).map(x=>x.id),[films[2],films[1],films[4],films[0],films[3],films[5]].map(x=>x.id));assert.deepEqual(filterCatalog(films,s,{status:'watched',sort:'rating-desc'}).map(x=>x.id),[films[1].id]);assert.deepEqual(filterCatalog(films,s,{sort:'default'}),films);assert.deepEqual(filterCatalog(films,s,{status:'unwatched',sort:'rating-desc'}).map(x=>x.id).slice(0,2),[films[4].id,films[2].id]);assert.equal(filterCatalog(films,s,{sort:'rating-asc',query:films[0].title})[0].id,films[0].id)});

import {unreadNotifications} from '../model.js';
test('notifications contain no spoiler content, no own comments and only latest unanswered questions',()=>{
 const state=createState();state.comments[0].spoiler=true;state.comments[0].text='SECRET';
 state.wishes[0].user=state.profile;state.wishes[0].clarifications=[{id:'q0',time:'2026-12-20',replies:[]},{id:'q1',time:'2026-12-22',candidate:'Вариант',replies:[]}];
 assert.deepEqual(unreadNotifications(state).map(n=>n.kind),['wish','comment']);
 assert.equal(unreadNotifications(state)[0].question,'q1');
 assert.doesNotMatch(JSON.stringify(unreadNotifications(state)),/SECRET/);
 state.notificationReads=['demo-a'];assert.deepEqual(unreadNotifications(state).map(n=>n.kind),['wish']);
 state.wishes[0].clarifications[1].replies.push({text:'Да'});assert.deepEqual(unreadNotifications(state),[]);
 state.wishes[0].clarifications.push({id:'q2',time:'2026-12-23',replies:[]});assert.equal(unreadNotifications(state)[0].question,'q2');
 state.wishes[0].state='done';assert.deepEqual(unreadNotifications(state),[]);
});

test('wish clarification notifications reach only the author; feedback export stays separate',()=>{const s=createState();s.wishes[0].clarifications=[{id:'q',time:'2026-12-22',replies:[]}];assert.equal(unreadNotifications(s).filter(n=>n.kind==='wish').length,0);s.profile='friend';assert.equal(unreadNotifications(s).filter(n=>n.kind==='wish').length,1);s.wishes.push({id:'feedback',user:'friend',text:'Ошибка на сайте',category:'feedback',state:'pending',time:'2026-12-23'});assert.doesNotMatch(pendingText(s),/Ошибка на сайте/);assert.match(pendingText(s,'feedback'),/Ошибка на сайте/);});

test('carousel randomizes across visits, keeps a stable order within each visit, and prioritizes wishes',()=>{
 const films=catalog.slice(0,20),s=createState(),ids=films.map(f=>f.id);
 s.status[s.profile]={};films.slice(0,10).forEach(f=>setStatus(s,f.id,'want'));setStatus(s,films[10].id,'watched');
 const first=shuffleCatalog(films,()=>0),second=shuffleCatalog(films,()=>0.99999);
 assert.deepEqual(films.map(f=>f.id),ids);
 assert.equal(new Set(first.map(f=>f.id)).size,films.length);
 const a=featuredCatalog(first,s),b=featuredCatalog(second,s);
 assert.equal(a.length,5);assert.equal(b.length,5);assert.notDeepEqual(a.map(f=>f.id),b.map(f=>f.id));
 assert.ok([...a,...b].every(f=>getStatus(s,f.id)==='want'));
 assert.deepEqual(featuredCatalog(first,s),a);
 s.status[s.profile]={};setStatus(s,films[10].id,'watched');setStatus(s,films[11].id,'watching');
 const none=featuredCatalog(first,s),other=featuredCatalog(second,s);
 assert.notDeepEqual(none.map(f=>f.id),other.map(f=>f.id));assert.ok([...none,...other].every(f=>getStatus(s,f.id)!=='watched'));
 setStatus(s,films[19].id,'want');assert.equal(featuredCatalog(first,s)[0].id,films[19].id);
});
