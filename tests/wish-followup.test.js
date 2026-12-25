import test from 'node:test';
import assert from 'node:assert/strict';
import {DriveSyncClient,DRIVE_HEADER,replayDriveRows} from '../drive-sync.js';
import {unreadNotifications,activeWishQuestion} from '../model.js';

const admin='g_101',member='g_102',outsider='g_103',time='2026-12-25T18:00:00Z';
const row=(id,who,action)=>[id,who,time,JSON.stringify(action)];
const seed=()=>[[...DRIVE_HEADER],row('j1',admin,{type:'join',name:'Owner'}),row('j2',member,{type:'join',name:'Visitor'})];
const add=(id,who=member)=>row(id,who,{type:'wish',text:'film'});
const finish=(id,ticket,added=['1'],followup)=>row(id,admin,{type:'wish-state',id:ticket,state:'done',result:{added,existing:[]},...(followup?{followup}:{})});
const follow=(id,ticket,who=member)=>row(id,who,{type:'wish-followup',id:ticket,text:id});
const read=(id,completion)=>row(id,member,{type:'notification-read',id:completion});
const view=rows=>replayDriveRows(rows,member);

test('completed wish reopens with original result and dialogue; no old notification resurfaces',()=>{
 const rows=seed();
 rows.push(add('w'),row('q',admin,{type:'wish-clarify',id:'w',text:'old question'}),finish('done1','w'),read('read1','done1'));
 assert.deepEqual(unreadNotifications(view(rows).data.state),[]);
 rows.push(follow('more','w'));
 let state=view(rows).data.state,w=state.wishes[0];
 assert.equal(w.text,'film');assert.equal(w.state,'pending');assert.equal(w.result,undefined);
 assert.equal(w.completion,undefined);assert.deepEqual(w.pastResults[0].added,['1']);assert.equal(w.pastResults[0].completionId,'done1');
 assert.equal(w.followups[0].id,'more');assert.equal(w.followups[0].afterQuestion,'q');assert.equal(w.clarifications[0].text,'old question');
 assert.equal(activeWishQuestion(w),null);assert.deepEqual(unreadNotifications(state),[]);
 rows.push(row('q2',admin,{type:'wish-clarify',id:'w',text:'fresh question',followup:'more'}));
 state=view(rows).data.state;assert.equal(activeWishQuestion(state.wishes[0]).id,'q2');assert.equal(unreadNotifications(state)[0].question,'q2');
 rows.push(row('a2',member,{type:'wish-reply',id:'w',question:'q2',text:'yes'}),finish('done2','w',['2'],'more'));
 state=view(rows).data.state;w=state.wishes[0];
 assert.equal(w.pastResults.length,1);assert.deepEqual(w.result.added,['2']);assert.deepEqual(unreadNotifications(state).map(n=>n.id),['done2']);
 rows.push(follow('admin-more','w',admin));state=view(rows).data.state;w=state.wishes[0];
 assert.equal(w.state,'pending');assert.deepEqual(w.pastResults.map(x=>x.completionId),['done1','done2']);assert.equal(w.followups.at(-1).user,admin);assert.equal(w.clarifications[1].replies[0].text,'yes');
 assert.deepEqual(unreadNotifications(state),[]);
});

test('reject other author, outsider, feedback; preserve pending message ordering and stale correlated assistant actions',()=>{
 const rows=seed();rows.push(add('own',admin),add('friend'),row('feedback',member,{type:'feedback',text:'not film'}),follow('bad-own','own'),follow('outsider','friend',outsider),follow('bad-feedback','feedback'),follow('a','friend'),follow('b','friend',admin),follow('b','friend',admin),finish('stale','friend',['1'],'a'),row('stale-question',admin,{type:'wish-clarify',id:'friend',text:'stale',followup:'a'}),row('new-question',admin,{type:'wish-clarify',id:'friend',text:'fresh',followup:'b'}));
 const result=view(rows),w=result.data.state.wishes.find(x=>x.id==='friend');
 assert.equal(w.state,'pending');assert.deepEqual(w.followups.map(m=>m.id),['a','b']);
 assert.equal(w.clarifications[0].id,'new-question');assert.equal(w.clarifications.length,1);
 for(const id of ['bad-own','outsider','bad-feedback','stale','stale-question'])assert.equal(result.applied.has(id),false);
 assert.equal(result.data.state.wishes.find(x=>x.id==='own').followups,undefined);
 assert.equal(result.data.state.wishes.find(x=>x.id==='feedback').followups,undefined);
});

test('Drive action permissions: a visitor cannot append to owner wish; both parties can continue visitor wish',async()=>{
 const rows=seed();rows.push(add('own',admin),add('friend'),finish('finished','friend'));
 function client(sub){
  let counter=0;
  return new DriveSyncClient({clientId:'testing.apps.googleusercontent.com',appId:'1234',apiKey:'testing-public-key'},{storage:null,sessionStorage:null,uuid:()=> 'fresh-'+sub+'-'+(++counter),getToken:async()=>({token:'synthetic-'+sub,expiresIn:3600}),chooseSheet:async()=> 'synthetic-sheet',fetch:async(url,opt)=>{
   if(url.includes('userinfo'))return {ok:true,json:async()=>({sub})};
   if(opt.method==='POST'){rows.push(...JSON.parse(opt.body).values);return {ok:true,json:async()=>({})}}
   if(url.includes('WatchTogether'))return {ok:true,json:async()=>({values:rows})};
   return {ok:true,json:async()=>({values:[]})};
  }});
 }
 const a=client('101'),b=client('102');
 await a.connect();await b.connect();
 await assert.rejects(b.action({type:'wish-followup',id:'own',text:'oops'}),{code:'INVALID_ACTION'});
 await assert.rejects(b.action({type:'wish-followup',id:'friend',text:'   '}),{code:'INVALID_ACTION'});
 await b.action({type:'wish-followup',id:'friend',text:'visitor followup'});
 await a.action({type:'wish-followup',id:'friend',text:'owner followup'});
 const w=(await b.fetchSession()).state.wishes.find(w=>w.id==='friend');
 assert.equal(w.state,'pending');assert.deepEqual(w.followups.map(m=>m.user),[member,admin]);assert.equal(w.pastResults.length,1);
 const latest=w.followups.at(-1).id;
 await assert.rejects(a.action({type:'wish-state',id:'friend',state:'done',result:{added:['2'],existing:[]},followup:w.followups[0].id}),{code:'INVALID_ACTION'});
 const done=(await a.action({type:'wish-state',id:'friend',state:'done',result:{added:['2'],existing:[]},followup:latest})).state.wishes.find(w=>w.id==='friend');
 assert.equal(done.state,'done');assert.deepEqual(done.result.added,['2']);
});
