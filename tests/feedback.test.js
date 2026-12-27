import test from 'node:test';
import assert from 'node:assert/strict';
import {DriveSyncClient,DRIVE_HEADER,replayDriveRows} from '../drive-sync.js';
import {unreadNotifications} from '../model.js';
import {attachmentRows,cleanAttachments,cleanFeedbackAction,decodeAttachment,appendedAttachmentStart,MAX_ATTACHMENT_BYTES,ATTACHMENT_CHUNK} from '../feedback.js';
const t='2026-12-25T13:00:00Z',actor='g_101',visitor='g_102';
const row=(id,who,action)=>[id,who,t,JSON.stringify(action)];
const seed=()=>[[...DRIVE_HEADER],row('j1',actor,{type:'join',name:'Owner'}),row('j2',visitor,{type:'join',name:'Friend'})];
const bytes=new Uint8Array(100000);bytes.set([137,80,78,71,13,10,26,10]);
const data=attachmentRows('a1',bytes,'image/png');
const ref={id:'a1',name:'shot.png',mime:'image/png',size:bytes.length,start:2,count:data.length};

test('private screenshot chunking and validation: bounded rows, exact bytes, no external URLs',()=>{
 assert.ok(data.length>1);assert.ok(data.every(r=>r[2].length<=ATTACHMENT_CHUNK));
 assert.deepEqual(decodeAttachment(data,ref),bytes);
 assert.equal(appendedAttachmentStart({updates:{updatedRange:"'FeedbackAttachments'!A2:C6",updatedRows:5}},5),2);
 assert.throws(()=>appendedAttachmentStart({updates:{updatedRange:'WatchTogether!A2:C6',updatedRows:5}},5));
 assert.equal(cleanAttachments([{...ref,mime:'image/svg+xml'}]),null);
 assert.equal(cleanAttachments([{...ref,size:MAX_ATTACHMENT_BYTES+1}]),null);
 assert.equal(cleanAttachments([{...ref,start:1}]),null);
 assert.equal(cleanAttachments([ref,ref]),null);
 assert.throws(()=>decodeAttachment(data.map((r,i)=>i===1?[r[0],0,r[2]]:r),ref));
 assert.throws(()=>decodeAttachment(data.slice(1),ref));
 assert.throws(()=>decodeAttachment(data.map((r,i)=>i===0?['wrong',r[1],r[2]]:r),ref));
 assert.throws(()=>attachmentRows('bad',new Uint8Array(12),'image/png'));
 assert.equal(cleanFeedbackAction({type:'feedback-answer',id:'w',text:'Hi',status:'done',link:'javascript:alert(1)'}),null);
});

test('legacy wishes untouched; assistant-only answer, author-only reply, reopen closed and notification reads persist',()=>{
 const rows=seed();
 rows.push(row('f1',visitor,{type:'feedback',subject:'Bug',text:'Example',attachments:[ref]}),
 row('w1',visitor,{type:'wish',text:'Film'}),
 row('wrong1',visitor,{type:'feedback-answer',id:'f1',text:'Not assistant',status:'done'}),
 row('wrong2',actor,{type:'feedback-answer',id:'w1',text:'Not feedback',status:'done'}),
 row('a1',actor,{type:'feedback-answer',id:'f1',text:'Check',status:'needs_info',link:'https://example.test/ok',attachments:[ref]}),
 row('wrong3',actor,{type:'feedback-reply',id:'f1',text:'Not owner'}),
 row('r1',visitor,{type:'feedback-reply',id:'f1',text:'',attachments:[ref]}),
 row('a2',actor,{type:'feedback-answer',id:'f1',text:'Done!',status:'done'}),
 row('read1',actor,{type:'notification-read',id:'a1'}));
 let replay=replayDriveRows(rows,visitor),f=replay.data.state.wishes.find(w=>w.id==='f1');
 assert.equal(f.state,'done');assert.equal(f.feedbackStatus,'done');
 assert.deepEqual(f.messages.map(m=>m.id),['a1','r1','a2']);
 assert.deepEqual(f.messages.map(m=>m.author),['assistant','visitor','assistant']);
 assert.equal(f.attachments.length,1);assert.equal(f.messages[0].link,'https://example.test/ok');
 assert.deepEqual(new Set(unreadNotifications(replay.data.state).map(x=>x.id)),new Set(['a1','a2']));
 assert.deepEqual(unreadNotifications(replayDriveRows(rows,actor).data.state),[]);
 for(const id of ['wrong1','wrong2','wrong3','read1'])assert.equal(replay.applied.has(id),false);
 rows.push(row('read2',visitor,{type:'notification-read',id:'a1'}),row('r2',visitor,{type:'feedback-reply',id:'f1',text:'Again'}));
 replay=replayDriveRows(rows,visitor);f=replay.data.state.wishes.find(w=>w.id==='f1');
 assert.equal(f.state,'pending');assert.equal(f.feedbackStatus,'new');
 assert.deepEqual(unreadNotifications(replay.data.state).map(x=>x.id),['a2']);
 assert.deepEqual(replay.data.state.wishes.find(w=>w.id==='w1').clarifications,[]);
});

test('attachments never fetched during replay or polling; authenticated exact range only',async()=>{
 const rows=seed();rows.push(row('f1',visitor,{type:'feedback',text:'test',attachments:[ref]}));
 const calls=[];
 const client=new DriveSyncClient({clientId:'testing.apps.googleusercontent.com',appId:'1234',apiKey:'testing-public-key'},{storage:null,sessionStorage:null,uuid:()=>ref.id,getToken:async()=>({token:'synthetic',expiresIn:3600}),chooseSheet:async()=> 'synthetic-sheet',fetch:async(url,opt)=>{
   calls.push([decodeURIComponent(url),opt]);
   if(url.includes('userinfo'))return {ok:true,json:async()=>({sub:'102'})};
   if(url.includes('WatchTogether'))return {ok:true,json:async()=>({values:rows})};
   if(url.includes('FeedbackAttachments')&&opt.method==='POST')return {ok:true,json:async()=>({updates:{updatedRange:'FeedbackAttachments!A2:C6',updatedRows:5}})};
   if(url.includes('FeedbackAttachments'))return {ok:true,json:async()=>({values:data})};
   return {ok:true,json:async()=>({values:[]})};
 }});
 await client.connect();await client.fetchSession();
 assert.equal(calls.some(([u])=>u.includes('FeedbackAttachments')),false);
 await assert.rejects(client.readFeedbackImage({...ref,id:'unknown'}),{code:'PERMISSION'});
 assert.equal(calls.some(([u])=>u.includes('FeedbackAttachments')),false);
 const blob=await client.readFeedbackImage(ref);assert.deepEqual(new Uint8Array(await blob.arrayBuffer()),bytes);
 assert.equal(calls.at(-1)[0].includes("FeedbackAttachments'!A2:C6"),true);
 assert.equal(calls.at(-1)[1].headers.Authorization,'Bearer synthetic');
 await assert.rejects(client.action({type:'feedback-answer',id:'f1',status:'done',text:'fake'}),{code:'INVALID_ACTION'});
 client.disconnect();await assert.rejects(client.readFeedbackImage(ref),{code:'AUTH_REQUIRED'});
});

test('application isolates another participant feedback and attachment refs while preserving shared film wishes',async()=>{
 const otherBytes=new Uint8Array(20);otherBytes.set([137,80,78,71,13,10,26,10]);
 const otherRef={id:'owner-attachment',name:'owner.png',mime:'image/png',size:20,start:200,count:1};
 const rows=seed();rows.push(row('owner-ticket',actor,{type:'feedback',subject:'Owner private',text:'Owner-only feedback',attachments:[otherRef]}),row('visitor-ticket',visitor,{type:'feedback',text:'Normal feature idea',attachments:[ref]}),row('public-wish',actor,{type:'wish',text:'Shared film wish'}),row('owner-answer',actor,{type:'feedback-answer',id:'owner-ticket',text:'Owner-only answer',status:'done'}),row('owner-old-question',actor,{type:'wish-clarify',id:'owner-ticket',text:'Owner-only legacy question'}),row('bad-reply',visitor,{type:'feedback-reply',id:'owner-ticket',text:'Reveal private information'}));
 const member=replayDriveRows(rows,visitor);assert.deepEqual(member.data.state.wishes.map(w=>w.id).sort(),['public-wish','visitor-ticket']);assert(!JSON.stringify(member.data.state).includes('Owner-only'));assert.equal(member.applied.has('bad-reply'),false);
 const ownerView=replayDriveRows(rows,actor).data.state.wishes;assert.deepEqual(ownerView.map(w=>w.id).sort(),['owner-ticket','public-wish','visitor-ticket']);
 const outsider=replayDriveRows(rows,'g_999').data;assert.equal(outsider.user,null);assert.equal(outsider.state.wishes.some(w=>w.category==='feedback'),false);
 const calls=[];const client=new DriveSyncClient({clientId:'testing.apps.googleusercontent.com',appId:'1234',apiKey:'testing-public-key'},{storage:null,sessionStorage:null,uuid:()=>ref.id,getToken:async()=>({token:'synthetic',expiresIn:3600}),chooseSheet:async()=> 'synthetic-sheet',fetch:async(url,opt)=>{
 calls.push([decodeURIComponent(url),opt]);if(url.includes('userinfo'))return {ok:true,json:async()=>({sub:'102'})};if(url.includes('WatchTogether'))return {ok:true,json:async()=>({values:rows})};if(url.includes('FeedbackAttachments'))return {ok:true,json:async()=>({values:data})};return {ok:true,json:async()=>({values:[]})};}});
 await client.connect();await client.fetchSession();await assert.rejects(client.readFeedbackImage(otherRef),{code:'PERMISSION'});assert.equal(calls.some(([u])=>u.includes('FeedbackAttachments')),false);
 await assert.rejects(client.action({type:'feedback-reply',id:'owner-ticket',text:'try accessing another ticket'}),{code:'INVALID_ACTION'});
 assert.equal((await client.readFeedbackImage(ref)).type,'image/png');assert.equal(calls.at(-1)[0].includes("FeedbackAttachments'!A2:C6"),true);
});
