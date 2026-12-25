import test from 'node:test';
import assert from 'node:assert/strict';
import {unreadNotifications} from '../model.js';
import {DriveSyncClient,DRIVE_HEADER,TAB_SESSION_KEY,parsePrivateLinks,parsePrivateIcons,validPrivateIcon,replayDriveRows,driveConfigured,validAvatar,drivePollDelay,createDrivePoller} from '../drive-sync.js';

const config={clientId:'testing.apps.googleusercontent.com',appId:'1234',apiKey:'testing-public-key',filmIds:['1','2']};
const time='2026-12-22T12:00:00.000Z';
const actor1='g_101',actor2='g_102';
const row=(id,actor,action)=>[id,actor,time,JSON.stringify(action)];
const seed=()=>[[...DRIVE_HEADER],row('j1',actor1,{type:'join',name:'Саня'}),row('j2',actor2,{type:'join',name:'Друг'})];

test('append order and unique operation IDs preserve parallel comments and separate statuses',()=>{
  const rows=seed();
  rows.push(row('c1',actor1,{type:'comment',film:'1',text:'Первый',spoiler:false}),row('c2',actor2,{type:'comment',film:'1',text:'Второй',spoiler:true}),
    row('c1',actor1,{type:'comment',film:'1',text:'Первый',spoiler:false}),row('s1',actor1,{type:'status',film:'1',status:'watched'}),
    row('s2',actor2,{type:'status',film:'1',status:'want'}));
  const {data}=replayDriveRows(rows,actor1,new Set(['1']));
  assert.deepEqual(data.state.comments.map(x=>x.text),['Первый','Второй']);
  assert.equal(data.state.status[actor1]['1'],'watched');assert.equal(data.state.status[actor2]['1'],'want');
  assert.equal(data.user.admin,true);assert.equal(data.profiles[actor2].admin,false);
});
test('replay rejects third account, author impersonation through body, invalid actions, friend admin actions',()=>{
  const rows=seed();
  rows.push(row('j3','g_103',{type:'join',name:'Третий'}),row('c1',actor1,{type:'comment',film:'1',text:'Комментарий',user:actor2}),
    row('d1',actor2,{type:'delete-comment',id:'c1'}),row('c3','g_103',{type:'comment',film:'1',text:'Чужой'}),
    row('w1',actor2,{type:'wish',text:'Дорама'}),row('s1',actor2,{type:'wish-state',id:'w1',state:'done'}),
    row('s2',actor1,{type:'status',film:'999',status:'watched'}),row('s3',actor1,{type:'status',film:'1',status:'bad'}));
  const {data}=replayDriveRows(rows,actor2,new Set(['1']));
  assert.equal(Object.keys(data.profiles).length,2);assert.equal(data.state.comments.length,1);assert.equal(data.state.comments[0].user,actor1);
  assert.equal(data.state.wishes[0].state,'pending');assert.deepEqual(data.state.status[actor1],{});
});
test('only own deletion, admin wishlist transition and unmark are applied',()=>{
  const rows=seed();
  rows.push(row('c1',actor1,{type:'comment',film:'1',text:'Удалить'}),row('w1',actor2,{type:'wish',text:'Новый фильм'}),
    row('s1',actor1,{type:'status',film:'1',status:'want'}),row('s2',actor1,{type:'status',film:'1',status:'none'}),
    row('d1',actor1,{type:'delete-comment',id:'c1'}),row('w2',actor1,{type:'wish-state',id:'w1',state:'done'}));
  const {data}=replayDriveRows(rows,actor1);
  assert.equal(data.state.comments.length,0);assert.equal(data.state.wishes[0].state,'done');assert.deepEqual(data.state.status[actor1],{});
});
test('unknown or blank spreadsheet is refused',()=>{
  assert.throws(()=>replayDriveRows([],actor1),{code:'WRONG_SHEET'});
  assert.throws(()=>replayDriveRows([['id','actor','time','event']],actor1),{code:'WRONG_SHEET'});
});
function fakeGoogle(initialRows=[[...DRIVE_HEADER]],privateRows=[],iconRows=[]){
  const rows=structuredClone(initialRows),calls=[];
  let breakAppend=false,breakRead=false;
  async function fetch(url,options){
    calls.push({url,options});
    const token=options.headers.Authorization;
    if(url.includes('userinfo'))return {ok:true,json:async()=>({sub:token.split('-').at(-1)})};
    if(url.includes('PrivateLinkIcons'))return {ok:true,json:async()=>({values:structuredClone(iconRows)})};
    if(url.includes('PrivateLinks'))return {ok:true,json:async()=>({values:structuredClone(privateRows)})};
    if(url.includes(':append')){
      const op=JSON.parse(options.body).values[0];rows.push(op);
      if(breakAppend){breakAppend=false;breakRead=true;throw Error('lost response')}
      return {ok:true,json:async()=>({updates:{updatedRows:1}})};
    }
    if(breakRead){breakRead=false;throw Error('lost read')}
    return {ok:true,json:async()=>({values:structuredClone(rows)})};
  }
  return {rows,calls,fetch,loseNextResponse(){breakAppend=true}};
}
function memoryStorage(){const values=new Map();return {values,getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)}}
function client(api,sub,storage=memoryStorage(),now=()=>Date.parse(time)){
  let seq=0,picks=0;
  const c=new DriveSyncClient(config,{fetch:api.fetch,storage,now,uuid:()=>sub+'-'+(++seq),getToken:async()=>({token:'token-'+sub,expiresIn:3600}),chooseSheet:async()=>{picks++;return 'shared-sheet'}});
  return {c,storage,picks:()=>picks};
}
test('two independently authenticated clients connect, append simultaneously and see shared state; raw input is safe',async()=>{
  const api=fakeGoogle(),a=client(api,'101'),b=client(api,'102');
  assert.equal((await a.c.connect({name:'Саня'})).user.admin,true);
  assert.equal((await b.c.connect({name:'Друг'})).user.admin,false);
  await Promise.all([a.c.action({type:'comment',film:'1',text:'=FORMULA'}),b.c.action({type:'comment',film:'1',text:'Другой'})]);
  await Promise.all([a.c.action({type:'status',film:'1',status:'watched'}),b.c.action({type:'status',film:'1',status:'want'})]);
  const x=await a.c.fetchSession(), y=await b.c.fetchSession();
  assert.equal(x.state.comments.length,2);assert.deepEqual(x.state.comments,y.state.comments);
  assert.equal(x.state.status[actor1]['1'],'watched');assert.equal(y.state.status[actor2]['1'],'want');
  assert.ok(api.calls.filter(c=>c.options.method==='POST').every(c=>c.url.includes('valueInputOption=RAW')&&c.url.includes('insertDataOption=INSERT_ROWS')));
  assert.ok(!JSON.stringify([...a.storage.values]).includes('token-101'));
  a.c.disconnect();await a.c.connect({name:'Саня'});assert.equal(a.picks(),1);
  const third=client(api,'103');
  await assert.rejects(third.c.connect({name:'Третий'}),{code:'FULL'});
});
test('lost append and confirmation response: retry same operation returns the existing event; no duplicate row',async()=>{
  const api=fakeGoogle(seed()),a=client(api,'101');await a.c.connect();
  api.loseNextResponse();const action={type:'comment',film:'1',text:'один раз'};
  await assert.rejects(a.c.action(action),{code:'NETWORK'});
  assert.equal((await a.c.action(action)).state.comments.length,1);
  assert.equal(api.rows.filter(r=>r[3]?.includes('один раз')).length,1);
});
test('auth expiry requires reconnect, new actions are not sent, file remembered',async()=>{
  const api=fakeGoogle(seed());let now=Date.parse(time);const a=client(api,'101',memoryStorage(),()=>now);
  await a.c.connect();now+=3601*1000;
  await assert.rejects(a.c.action({type:'status',film:'1',status:'want'}),{code:'AUTH_REQUIRED'});
  assert.equal(api.rows.length,3);await a.c.connect();assert.equal(a.picks(),1);
});
test('config is explicit and delay is adaptive',()=>{
  assert.equal(driveConfigured({}),false);assert.equal(driveConfigured(config),true);
  assert.equal(drivePollDelay('detail'),5000);assert.equal(drivePollDelay('catalog'),30000);assert.equal(drivePollDelay('detail',true),null);
});
test('polling stops hidden, refreshes immediately on return, reschedules and never overlaps',async()=>{
  let counter=0,view='catalog',id=0,listener;
  const tasks=new Map(), fakeTimers={setTimeout(fn,delay){tasks.set(++id,{fn,delay});return id},clearTimeout(i){tasks.delete(i)}};
  const doc={hidden:false,addEventListener(_,fn){listener=fn},removeEventListener(){listener=null}};
  const poll=createDrivePoller({refresh:async()=>{counter++},getView:()=>view,documentRef:doc,timers:fakeTimers});
  poll.start();assert.equal([...tasks.values()][0].delay,30000);
  view='detail';poll.reschedule();assert.equal([...tasks.values()][0].delay,5000);
  doc.hidden=true;listener();assert.equal(tasks.size,0);
  doc.hidden=false;listener();const [key,x]=[...tasks.entries()][0];assert.equal(x.delay,0);tasks.delete(key);await x.fn();
  assert.equal(counter,1);assert.equal([...tasks.values()][0].delay,5000);poll.stop();assert.equal(tasks.size,0);assert.equal(listener,null);
});

test('profile edit is limited to own identity and retains past comments/marks',async()=>{
 const api=fakeGoogle(seed()),a=client(api,'101'),b=client(api,'102');
 await a.c.connect();await b.c.connect();
 const c=(await a.c.action({type:'comment',film:'1',text:'Старый комментарий'})).state.comments[0];
 await a.c.action({type:'status',film:'1',status:'want'});
 const avatar='data:image/jpeg;base64,/9j/2Q==';
 assert.ok(validAvatar(avatar));assert.ok(!validAvatar('data:image/svg+xml;base64,PHN2Zz4='));
 const data=await a.c.action({type:'profile',name:'Саня',avatar,actor:actor2});
 assert.equal(data.user.id,actor1);assert.equal(data.user.name,'Саня');
 assert.equal(data.profiles[actor1].avatar,avatar);assert.equal(data.profiles[actor2].name,'Друг');
 assert.equal(data.state.comments[0].id,c.id);assert.equal(data.state.comments[0].user,actor1);
 assert.equal(data.state.status[actor1]['1'],'want');
 assert.equal((await b.c.fetchSession()).profiles[actor1].name,'Саня');
 assert.equal((await b.c.fetchSession()).profiles[actor1].avatar,avatar);
 a.c.disconnect();assert.equal((await a.c.connect({name:'Не менять'})).user.name,'Саня');
 await assert.rejects(a.c.action({type:'profile',name:'',avatar}),{code:'INVALID_ACTION'});
 await assert.rejects(a.c.action({type:'profile',name:'Саня',avatar:'data:image/svg+xml;base64,PHN2Zz4='}),{code:'INVALID_ACTION'});
 await assert.rejects(a.c.action({type:'profile',name:'Саня',avatar:'data:image/jpeg;base64,'+'A'.repeat(11001)}),{code:'INVALID_ACTION'});
 assert.equal((await a.c.action({type:'profile',name:'Саня',avatar:''})).profiles[actor1].avatar,'');
 const rows=seed();rows.push(row('x1','g_103',{type:'profile',name:'Чужой',avatar}),row('x2',actor2,{type:'profile',name:'Новый друг',avatar}));
 const replay=replayDriveRows(rows,actor1).data;
 assert.equal(replay.profiles[actor1].name,'Саня');assert.equal(replay.profiles[actor2].name,'Новый друг');assert.ok(!replay.profiles.g_103);
});

test('reload restores a verified Google tab session without OAuth popup, Picker, or appending rows',async()=>{
 const api=fakeGoogle(seed()),remembered=memoryStorage(),tab=memoryStorage();let now=Date.parse(time),popups=0,pickers=0;
 const make=()=>new DriveSyncClient(config,{fetch:api.fetch,storage:remembered,sessionStorage:tab,now:()=>now,uuid:()=>crypto.randomUUID(),getToken:async()=>{popups++;return {token:'token-101',expiresIn:3600}},chooseSheet:async()=>{pickers++;return 'shared-sheet'}});
 const a=make();await a.connect();await a.action({type:'status',film:'1',status:'want'});assert.equal(popups,1);assert.equal(pickers,1);
 const stored=JSON.parse(tab.getItem(TAB_SESSION_KEY));assert.equal(stored.expiresAt,now+3600000);assert.ok(!JSON.stringify([...remembered.values]).includes('token-101'));
 const before=api.rows.length; {
 const b=make();now+=120000;const data=await b.restore();assert.equal(data.user.id,actor1);assert.equal(data.state.status[actor1]['1'],'want');
 assert.equal(api.rows.length,before);assert.equal(popups,1);assert.equal(pickers,1);assert.equal(JSON.parse(tab.getItem(TAB_SESSION_KEY)).expiresAt,stored.expiresAt);
 b.disconnect();assert.equal(tab.getItem(TAB_SESSION_KEY),undefined);assert.equal(await make().restore(),null)
 }
 a.disconnect()
});
test('no saved token when checkbox disabled, and expired or invalid identity cannot resume',async()=>{
 const api=fakeGoogle(seed()),remembered=memoryStorage(),tab=memoryStorage();let now=Date.parse(time);
 const make=()=>new DriveSyncClient(config,{fetch:api.fetch,storage:remembered,sessionStorage:tab,now:()=>now,getToken:async()=>({token:'token-101',expiresIn:3600}),chooseSheet:async()=> 'shared-sheet'});
 const a=make();await a.connect({rememberTab:false});assert.equal(tab.getItem(TAB_SESSION_KEY),undefined);assert.equal(await make().restore(),null);
 await a.connect();const saved=JSON.parse(tab.getItem(TAB_SESSION_KEY));tab.setItem(TAB_SESSION_KEY,JSON.stringify({...saved,actor:actor2}));
 await assert.rejects(make().restore(),{code:'IDENTITY'});assert.equal(tab.getItem(TAB_SESSION_KEY),undefined);
 await a.connect();now+=3601000;assert.equal(await make().restore(),null);assert.equal(tab.getItem(TAB_SESSION_KEY),undefined);
 a.disconnect()
});

test('ratings replay from legacy sheets, stay isolated per actor, validate and clear only own score',()=>{
 const rows=seed();
 rows.push(row('s1',actor1,{type:'status',film:'1',status:'watched'}),row('r1',actor1,{type:'rating',film:'1',rating:8,user:actor2}),row('r2',actor2,{type:'rating',film:'1',rating:9}),row('r3',actor1,{type:'rating',film:'1',rating:7}),row('bad',actor1,{type:'rating',film:'1',rating:11}),row('bad2',actor1,{type:'rating',film:'2',rating:'8'}),row('bad3','g_103',{type:'rating',film:'1',rating:10}),row('bad4',actor1,{type:'rating',film:'999',rating:10}));
 let {data}=replayDriveRows(rows,actor1,new Set(['1','2']));
 assert.deepEqual(data.state.ratings,{[actor1]:{'1':7},[actor2]:{'1':9}});
 assert.equal(data.state.status[actor1]['1'],'watched');
 rows.push(row('r4',actor1,{type:'rating',film:'1',rating:0}));
 ({data}=replayDriveRows(rows,actor2,new Set(['1','2'])));
 assert.deepEqual(data.state.ratings,{[actor1]:{},[actor2]:{'1':9}});
 assert.equal(data.state.status[actor1]['1'],'watched');
});
test('independent Google clients save and clear ratings, both see latest rating without changing sheet schema',async()=>{
 const api=fakeGoogle(seed()),a=client(api,'101'),b=client(api,'102');
 await a.c.connect();await b.c.connect();
 await Promise.all([a.c.action({type:'rating',film:'1',rating:8}),b.c.action({type:'rating',film:'1',rating:9})]);
 assert.deepEqual((await a.c.fetchSession()).state.ratings,{[actor1]:{'1':8},[actor2]:{'1':9}});
 await a.c.action({type:'rating',film:'1',rating:0});
 assert.deepEqual((await b.c.fetchSession()).state.ratings,{[actor1]:{},[actor2]:{'1':9}});
 assert.deepEqual(api.rows[0],DRIVE_HEADER);
 assert.ok(api.rows.every(r=>r.length===4));
 await assert.rejects(a.c.action({type:'rating',film:'1',rating:11}));
});

test('wish clarification append-only history: trusted admin asks, either member replies to latest question',()=>{
  const rows=seed();
  rows.push(row('w',actor2,{type:'wish',text:'Какой-то фильтр'}),
    row('bad','g_103',{type:'wish-clarify',id:'w',text:'Плохой'}),
    row('bad2',actor2,{type:'wish-clarify',id:'w',text:'Не админ'}),
    row('bad3',actor1,{type:'wish-clarify',id:'w',text:'URL',url:'javascript:alert(1)'}),
    row('q1',actor1,{type:'wish-clarify',id:'w',candidate:'Фильтр',url:'https://example.com/movie',text:'Этот фильм?',user:actor2}),
    row('r1',actor2,{type:'wish-reply',id:'w',question:'q1',text:'Да',user:actor1}),
    row('r2',actor1,{type:'wish-reply',id:'w',question:'q1',text:'Подтверждаю'}),
    row('q2',actor1,{type:'wish-clarify',id:'w',text:'Какой год?'}),
    row('stale',actor2,{type:'wish-reply',id:'w',question:'q1',text:'2025'}),
    row('r3',actor2,{type:'wish-reply',id:'w',question:'q2',text:'2025'}),
    row('r3',actor2,{type:'wish-reply',id:'w',question:'q2',text:'2025'}));
  const {data,applied}=replayDriveRows(rows,actor1);
  const w=data.state.wishes[0];
  assert.equal(w.state,'pending');
  assert.equal(w.clarifications.length,2);
  assert.deepEqual(w.clarifications[0],{id:'q1',user:actor1,time,text:'Этот фильм?',candidate:'Фильтр',url:'https://example.com/movie',replies:[{id:'r1',user:actor2,time,text:'Да'},{id:'r2',user:actor1,time,text:'Подтверждаю'}]});
  assert.deepEqual(w.clarifications[1].replies,[{id:'r3',user:actor2,time,text:'2025'}]);
  assert.ok(!applied.has('stale')&&!applied.has('bad2'));
  rows.push(row('done',actor1,{type:'wish-state',id:'w',state:'done'}),
    row('r4',actor2,{type:'wish-reply',id:'w',question:'q2',text:'Закрыто'}),
    row('q3',actor1,{type:'wish-clarify',id:'w',text:'Закрыто'}));
  const done=replayDriveRows(rows,actor1).data.state.wishes[0];
  assert.equal(done.state,'done');assert.deepEqual(done.clarifications,w.clarifications);
  rows.push(row('del',actor2,{type:'delete-wish',id:'w'}));
  assert.equal(replayDriveRows(rows,actor1).data.state.wishes.length,0);
});
test('Drive clients share clarification and enforce latest-question and admin permissions before append',async()=>{
  const api=fakeGoogle(seed()),a=client(api,'101'),b=client(api,'102');await a.c.connect();await b.c.connect();
  let w=(await b.c.action({type:'wish',text:'Фильм'})).state.wishes[0];
  await assert.rejects(b.c.action({type:'wish-clarify',id:w.id,text:'Нельзя'}));
  w=(await a.c.action({type:'wish-clarify',id:w.id,text:'Это Фильтр?',candidate:'Фильтр (2025)',url:'https://example.com/'})).state.wishes[0];
  const q=w.clarifications[0];assert.equal(q.replies.length,0);
  await assert.rejects(b.c.action({type:'wish-reply',id:w.id,question:'missing',text:'Да'}));
  await b.c.action({type:'wish-reply',id:w.id,question:q.id,text:'Да'});
  const view=(await a.c.fetchSession()).state.wishes[0];assert.equal(view.state,'pending');assert.equal(view.clarifications[0].replies[0].text,'Да');
});

test('notification read events are actor-specific, durable and validated against other comments',()=>{
 const rows=seed();
 rows.push(row('premature',actor1,{type:'notification-read',id:'c2'}),row('c1',actor1,{type:'comment',film:'1',text:'Свой'}),row('c2',actor2,{type:'comment',film:'1',text:'Чужой'}),
 row('invalid',actor1,{type:'notification-read',id:'c1'}),row('intruder','g_103',{type:'notification-read',id:'c2'}),row('r1',actor1,{type:'notification-read',id:'c2',user:actor2}));
 let replay=replayDriveRows(rows,actor1);
 assert.deepEqual(replay.data.state.notificationReads,['c2']);
 assert.deepEqual(replayDriveRows(rows,actor2).data.state.notificationReads,[]);
 for(const id of ['invalid','intruder','premature'])assert.ok(!replay.applied.has(id));
 rows.push(row('r2',actor2,{type:'notification-read',id:'c1'}),row('d',actor2,{type:'delete-comment',id:'c2'}));
 assert.deepEqual(replayDriveRows(rows,actor1).data.state.notificationReads,[]);
 assert.deepEqual(replayDriveRows(rows,actor2).data.state.notificationReads,['c1']);
});

test('notification read operation works across two Google sessions and rejects own comments',async()=>{
 const api=fakeGoogle(seed()),a=client(api,'101'),b=client(api,'102');await a.c.connect();await b.c.connect();
 const written=await a.c.action({type:'comment',film:'1',text:'Привет'}),id=written.state.comments[0].id;
 await assert.rejects(a.c.action({type:'notification-read',id}));
 const read=await b.c.action({type:'notification-read',id});
 assert.deepEqual(read.state.notificationReads,[id]);assert.deepEqual((await a.c.fetchSession()).state.notificationReads,[]);
 b.c.disconnect();await b.c.connect();assert.deepEqual((await b.c.fetchSession()).state.notificationReads,[id]);
});

test('first Google join hides historical comment notifications but keeps comments and later alerts',async()=>{
 const api=fakeGoogle(),a=client(api,'101'),b=client(api,'102');
 await a.c.connect({name:'Саня'});
 const first=await a.c.action({type:'comment',film:'1',text:'До подключения'});
 const oldId=first.state.comments[0].id;
 const wish=(await a.c.action({type:'wish',text:'Что за фильм?'})).state.wishes[0];
 await a.c.action({type:'wish-clarify',id:wish.id,text:'Нужно уточнение'});
 const joined=await b.c.connect({name:'Друг'});
 assert.equal(joined.state.comments[0].text,'До подключения');
 assert.deepEqual(joined.state.notificationReads,[oldId]);
 assert.deepEqual(unreadNotifications(joined.state).map(n=>n.kind),[]);
 assert.deepEqual(unreadNotifications((await a.c.fetchSession()).state).map(n=>n.kind),['wish']);
 const next=await a.c.action({type:'comment',film:'2',text:'После подключения'});
 const newId=next.state.comments.at(-1).id;
 const updated=await b.c.fetchSession();
 assert.deepEqual(unreadNotifications(updated.state).filter(n=>n.kind==='comment').map(n=>n.id),[newId]);
 b.c.disconnect();await b.c.connect();
 assert.deepEqual(unreadNotifications((await b.c.fetchSession()).state).filter(n=>n.kind==='comment').map(n=>n.id),[newId]);
 await b.c.action({type:'notification-read',id:newId});
 assert.deepEqual(unreadNotifications((await b.c.fetchSession()).state).map(n=>n.kind),[]);
 const other=await b.c.action({type:'comment',film:'1',text:'Ответ друга'});
 assert.deepEqual(unreadNotifications((await a.c.fetchSession()).state).filter(n=>n.kind==='comment').map(n=>n.id),[other.state.comments.at(-1).id]);
});

test('feedback is stored as a distinct shared event and retains clarification workflow',async()=>{const api=fakeGoogle(seed()),a=client(api,'101'),b=client(api,'102');await a.c.connect();await b.c.connect();const added=await b.c.action({type:'feedback',text:'Баг карточки'});const w=added.state.wishes[0];assert.equal(w.category,'feedback');assert.equal(JSON.parse(api.rows.at(-1)[3]).type,'feedback');const asked=await a.c.action({type:'wish-clarify',id:w.id,text:'Какая карточка?'});const q=asked.state.wishes[0].clarifications[0];assert.equal(unreadNotifications(asked.state).filter(n=>n.kind==='wish').length,0);assert.equal(unreadNotifications((await b.c.fetchSession()).state).filter(n=>n.kind==='wish').length,1);await b.c.action({type:'wish-reply',id:w.id,question:q.id,text:'Фильтр'});assert.equal((await a.c.action({type:'wish-state',id:w.id,state:'done'})).state.wishes[0].state,'done');});

test('private bookmarks load only after Google membership and clear on logout',async()=>{
 const rows=[['film_id','label','url','note','season'],['1','My bookmark','https://example.com/film','Personal','2'],['1','Duplicate','https://example.com/film','',''],['2','Bad URL','javascript:alert(1)','',''],['999','Unknown','https://example.com/other','','']];
 const api=fakeGoogle(seed(),rows),a=client(api,'101');
 assert.equal(Object.keys(a.c.privateLinks).length,0);
 assert.equal(api.calls.length,0);
 await a.c.connect();
 assert.equal(a.c.privateLinks['1'][0].label,'My bookmark');assert.equal(a.c.privateLinks['1'][0].season,2);
 assert.equal(a.c.privateLinks['1'].length,1);assert.equal(a.c.privateLinks['2'],undefined);assert.equal(a.c.privateLinks['999'],undefined);
 assert.ok(!JSON.stringify([...a.storage.values]).includes('example.com'));
 await a.c.action({type:'rating',film:'1',rating:7});assert.equal(a.c.privateLinks['1'].length,1);
 a.c.disconnect();assert.equal(Object.keys(a.c.privateLinks).length,0);
 assert.equal(Object.keys(parsePrivateLinks([['wrong header']],new Set(['1']))).length,0);
 const third=client(api,'103');await assert.rejects(third.c.connect(),{code:'FULL'});assert.equal(Object.keys(third.c.privateLinks).length,0);
});

test('existing profile on a fresh phone asks no name and restores shared data without writing',async()=>{
 const avatar='data:image/jpeg;base64,/9j/2Q==';
 const api=fakeGoogle([...seed(),row('p1',actor1,{type:'profile',name:'Саня',avatar}),row('s1',actor1,{type:'status',film:'1',status:'watched'}),row('r1',actor1,{type:'rating',film:'1',rating:8})]);
 const phone=client(api,'101');let prompts=0;
 const data=await phone.c.connect({requestName:async()=>{prompts++;return 'Не менять'}});
 assert.equal(phone.picks(),1);assert.equal(prompts,0);
 assert.equal(data.user.name,'Саня');assert.equal(data.profiles[actor1].avatar,avatar);
 assert.equal(data.state.status[actor1]['1'],'watched');assert.equal(data.state.ratings[actor1]['1'],8);
 assert.equal(api.calls.filter(c=>c.options.method==='POST').length,0);
});

test('new participant asks name only after verified identity, spreadsheet selection and read',async()=>{
 const api=fakeGoogle(seed().slice(0,2)),phone=client(api,'102');let prompts=0;
 const data=await phone.c.connect({requestName:async()=>{
  prompts++;assert.equal(phone.picks(),1);
  assert.ok(api.calls.some(c=>c.url.includes('userinfo')));
  assert.ok(api.calls.some(c=>c.url.includes('/values/')));
  assert.equal(api.rows.length,2);
  return 'Друг';
 }});
 assert.equal(prompts,1);assert.equal(data.user.name,'Друг');
 assert.equal(api.rows.length,3);
});

test('cancel name, expired token, or full group never appends a join',async()=>{
 const api=fakeGoogle(seed().slice(0,2)),phone=client(api,'102');
 await assert.rejects(phone.c.connect({requestName:async()=>null}),{code:'CANCELED'});
 assert.equal(api.rows.length,2);assert.equal(phone.c.connected,false);
 let now=Date.parse(time);const exp=client(api,'102',memoryStorage(),()=>now);
 await assert.rejects(exp.c.connect({requestName:async()=>{now+=3601000;return 'Друг'}}),{code:'AUTH_REQUIRED'});
 assert.equal(api.rows.length,2);
 const full=client(fakeGoogle(seed()),'103');
 await assert.rejects(full.c.connect({requestName:async()=>{assert.fail('must not ask name')}}),{code:'FULL'});
});

test('joining on desktop while the phone name dialog is open reuses the saved profile',async()=>{
 const api=fakeGoogle(seed().slice(0,2)),phone=client(api,'102'),desktop=client(api,'102');
 const data=await phone.c.connect({requestName:async()=>{
  await desktop.c.connect({name:'Имя с компьютера'});return 'Имя с телефона';
 }});
 assert.equal(data.user.name,'Имя с компьютера');assert.equal(api.rows.length,3);
});

test('private provider icons load in memory only for verified members and clear on logout',async()=>{
 const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a+8sAAAAASUVORK5CYII=';
 const icons=[['label','icon_png'],['Private test',png],['Bad','https://example.com/icon.png'],['Unsafe','data:image/svg+xml;base64,PHN2Zz4=']];
 const rows=[['film_id','label','url','note','season'],['1','Private test','https://example.com/film','','']];
 const api=fakeGoogle(seed(),rows,icons),a=client(api,'101');
 assert.equal(validPrivateIcon(png),true);
 assert.equal(Object.keys(a.c.privateIcons).length,0);
 assert.equal(api.calls.length,0);
 await a.c.connect();
 assert.equal(a.c.privateIcons['Private test'],png);
 assert.equal(a.c.privateIcons.Bad,undefined);assert.equal(a.c.privateIcons.Unsafe,undefined);
 assert.ok(!JSON.stringify([...a.storage.values]).includes(png));
 assert.ok(!Object.hasOwn(a.c.connection,'privateIcons'));
 a.c.disconnect();assert.equal(Object.keys(a.c.privateIcons).length,0);
 assert.equal(Object.keys(a.c.privateLinks).length,0);
 const third=client(api,'103');await assert.rejects(third.c.connect(),{code:'FULL'});
 assert.equal(Object.keys(third.c.privateIcons).length,0);
});
test('private icon parser accepts only genuine PNG data URI shape and expected header',()=>{
 const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a+8sAAAAASUVORK5CYII=';
 assert.equal(parsePrivateIcons([['label','icon_png'],['OK',png]]).OK,png);
 assert.deepEqual(Object.keys(parsePrivateIcons([['wrong','header'],['OK',png]])),[]);
 for(const value of [null,'data:image/png;base64,AAAAAAAA','javascript:alert(1)','data:image/svg+xml;base64,iVBORw0KGgo','data:image/png;base64,iVBORw0KGgo'+ 'A'.repeat(16000)])assert.equal(validPrivateIcon(value),false);
});

test('one finished wish has a single result covering multiple catalog IDs; reopening clears it',async()=>{
 const api=fakeGoogle(seed()),a=client(api,'101'),b=client(api,'102');await a.c.connect();await b.c.connect();
 const added=await b.c.action({type:'wish',text:'Дорама первая\nДорама вторая'});
 const id=added.state.wishes[0].id;
 const result={added:['1'],existing:['2']};
 await assert.rejects(b.c.action({type:'wish-state',id,state:'done',result}),{code:'INVALID_ACTION'});
 await assert.rejects(a.c.action({type:'wish-state',id,state:'done',result:{added:['1','1'],existing:[]}}),{code:'INVALID_ACTION'});
 await assert.rejects(a.c.action({type:'wish-state',id,state:'done',result:{added:['javascript:bad'],existing:[]}}),{code:'INVALID_ACTION'});
 assert.equal((await a.c.fetchSession()).state.wishes[0].state,'pending');
 const done=await a.c.action({type:'wish-state',id,state:'done',result});
 const w=done.state.wishes[0];assert.equal(w.state,'done');assert.deepEqual(w.result.added,['1']);assert.deepEqual(w.result.existing,['2']);
 const received=(await b.c.fetchSession()).state.wishes[0];assert.deepEqual(received.result,w.result);
 assert.equal(api.rows.filter(r=>r[3]?.includes('"type":"wish-state"')).length,1);
 await a.c.action({type:'wish-state',id,state:'pending'});
 assert.equal((await b.c.fetchSession()).state.wishes[0].result,undefined);
 await a.c.action({type:'wish-state',id,state:'done'});
 assert.equal((await b.c.fetchSession()).state.wishes[0].result,undefined);
});
test('completed film IDs still replay on an older catalog; feedback cannot acquire a film result',async()=>{
 const rows=seed();rows.push(row('wish1',actor2,{type:'wish',text:'Новый фильм'}),row('done1',actor1,{type:'wish-state',id:'wish1',state:'done',result:{added:['999'],existing:[]}}),row('feedback1',actor2,{type:'feedback',text:'Вёрстка'}),row('bad1',actor1,{type:'wish-state',id:'feedback1',state:'done',result:{added:['1'],existing:[]}}));
 const {data}=replayDriveRows(rows,actor2,new Set(['1','2']));
 assert.equal(data.state.wishes.find(w=>w.id==='wish1').state,'done');
 assert.deepEqual(data.state.wishes.find(w=>w.id==='wish1').result.added,['999']);
 assert.equal(data.state.wishes.find(w=>w.id==='feedback1').state,'pending');
});

test('actor favourites are personal, survive tab restoration and uncertain retry, never use a guest/local list',async()=>{
 const api=fakeGoogle(seed()),remembered=memoryStorage(),tab=memoryStorage();let popups=0;
 const make=()=>new DriveSyncClient(config,{fetch:api.fetch,storage:remembered,sessionStorage:tab,now:()=>Date.parse(time),uuid:()=>crypto.randomUUID(),getToken:async()=>{popups++;return {token:'token-101',expiresIn:3600}},chooseSheet:async()=> 'shared-sheet'});
 const first=make(),second=client(api,'102');await first.connect();await second.c.connect();
 await first.action({type:'actor-favorite',actorId:'81987',favorite:true,user:actor2});
 assert.deepEqual((await second.c.fetchSession()).state.favoriteActorIds,[]);
 await second.c.action({type:'actor-favorite',actorId:'107469',favorite:true});
 assert.deepEqual((await first.fetchSession()).state.favoriteActorIds,['81987']);
 api.loseNextResponse();
 const op={type:'actor-favorite',actorId:'113858',favorite:true};
 await assert.rejects(first.action(op),{code:'NETWORK'});
 assert.deepEqual((await first.action(op)).state.favoriteActorIds,['81987','113858']);
 assert.equal(api.rows.filter(r=>r[1]===actor1&&JSON.parse(r[3]||'{}').actorId==='113858').length,1);
 const before=api.rows.length;const resumed=make();
 assert.deepEqual((await resumed.restore()).state.favoriteActorIds,['81987','113858']);
 assert.equal(api.rows.length,before);assert.equal(popups,1);
 await resumed.action({type:'actor-favorite',actorId:'81987',favorite:false});
 assert.deepEqual((await resumed.fetchSession()).state.favoriteActorIds,['113858']);
 assert.deepEqual((await second.c.fetchSession()).state.favoriteActorIds,['107469']);
 await assert.rejects(resumed.action({type:'actor-favorite',actorId:'1234',favorite:true}),{code:'INVALID_ACTION'});
 assert.ok(!JSON.stringify([...remembered.values]).includes('favoriteActorIds'));
});
