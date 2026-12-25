import test from 'node:test';
import assert from 'node:assert/strict';
import {DriveSyncClient,DRIVE_HEADER,replayDriveRows} from '../drive-sync.js';
import {unreadNotifications,WISH_COMPLETION_NOTIFY_SINCE} from '../model.js';

const admin='g_101',member='g_102',old='2026-12-24T11:00:00Z',recent='2026-12-25T14:27:15Z',later='2026-12-25T14:29:00Z';
const row=(id,who,action,time=old)=>[id,who,time,JSON.stringify(action)];
const seed=()=>[[...DRIVE_HEADER],row('j1',admin,{type:'join',name:'Owner'}),row('j2',member,{type:'join',name:'Visitor'})];
const finish=(id,ticket,time=recent,who=admin)=>row(id,who,{type:'wish-state',id:ticket,state:'done',result:{added:['1'],existing:[]}},time);
const newWish=(id,who=member)=>row(id,who,{type:'wish',text:'film'});
const unread=(rows,who=member)=>unreadNotifications(replayDriveRows(rows,who).data.state).filter(n=>n.kind==='wish-done');

test('migration includes 25 Dec 14:27 completion, no old flood, owner only, no duplicate done rows',()=>{
 assert.equal(WISH_COMPLETION_NOTIFY_SINCE,Date.parse('2026-12-25T14:27:00Z'));
 const rows=seed();
 rows.push(newWish('old'),finish('old-done','old',old),finish('duplicate-old','old',later),
 newWish('recent'),finish('recent-done','recent'),finish('duplicate-recent','recent',later),
 newWish('own',admin),finish('own-done','own'),newWish('manual'),row('manual-done',admin,{type:'wish-state',id:'manual',state:'done'},recent),
 newWish('forged'),finish('bad-done','forged',recent,member),
 row('feedback',member,{type:'feedback',text:'Not a film'}),finish('bad-feedback','feedback',recent));
 assert.deepEqual(unread(rows),[{kind:'wish-done',id:'recent-done',ticket:'recent',time:recent}]);
 assert.deepEqual(unread(rows,admin).map(n=>n.id),['own-done']);
 const state=replayDriveRows(rows,member).data.state;
 assert.equal(state.wishes.find(w=>w.id==='recent').completion.id,'recent-done');
 assert.equal(state.wishes.find(w=>w.id==='old').completion.id,'old-done');
 assert.equal(state.wishes.find(w=>w.id==='forged').state,'pending');
});

test('read by author only, persists across replay, new completion after reopen',()=>{
 const rows=seed();
 rows.push(newWish('w'),finish('done1','w'),row('bad-read',admin,{type:'notification-read',id:'done1'},later));
 assert.deepEqual(unread(rows).map(n=>n.id),['done1']);
 rows.push(row('read1',member,{type:'notification-read',id:'done1'},later),finish('duplicate','w',later));
 assert.deepEqual(unread(rows),[]);
 assert.deepEqual(replayDriveRows(rows,member).data.state.notificationReads,['done1']);
 rows.push(row('reopen',admin,{type:'wish-state',id:'w',state:'pending'},later));
 assert.deepEqual(unread(rows),[]);
 assert.equal(replayDriveRows(rows,member).data.state.wishes[0].completion,undefined);
 rows.push(finish('done2','w',later));
 assert.deepEqual(unread(rows).map(n=>n.id),['done2']);
 rows.push(row('read2',member,{type:'notification-read',id:'done2'},later));
 assert.deepEqual(unread(rows),[]);
 rows.push(row('del',member,{type:'delete-wish',id:'w'},later));
 assert.deepEqual(unread(rows),[]);
});

test('Drive action rejects reading another member’s completion; durable author read',async()=>{
 const rows=seed();rows.push(newWish('w'),finish('done1','w'));
 function client(sub){
  return new DriveSyncClient({clientId:'testing.apps.googleusercontent.com',appId:'1234',apiKey:'testing-public-key'},{storage:null,sessionStorage:null,uuid:()=> 'read-op-'+sub,getToken:async()=>({token:'synthetic-'+sub,expiresIn:3600}),chooseSheet:async()=> 'synthetic-sheet',fetch:async(url,opt)=>{
   if(url.includes('userinfo'))return {ok:true,json:async()=>({sub})};
   if(opt.method==='POST'){rows.push(...JSON.parse(opt.body).values);return {ok:true,json:async()=>({})}}
   if(url.includes('WatchTogether'))return {ok:true,json:async()=>({values:rows})};
   return {ok:true,json:async()=>({values:[]})};
  }});
 }
 const a=client('101'),b=client('102');
 await a.connect();await b.connect();
 await assert.rejects(a.action({type:'notification-read',id:'done1'}),{code:'INVALID_ACTION'});
 assert.equal(unreadNotifications((await b.action({type:'notification-read',id:'done1'})).state).length,0);
 const fresh=client('102');assert.equal(unreadNotifications((await fresh.connect()).state).length,0);
});
