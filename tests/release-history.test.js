import test from 'node:test';
import assert from 'node:assert/strict';
import {releaseHistory,releasesThrough,cleanReleaseAttribution,formatReleaseAttribution} from '../release-history.js';
import {DriveSyncClient,DRIVE_HEADER,replayDriveRows} from '../drive-sync.js';
const owner='g_test-owner',member='g_test-member',outside='g_test-outsider';
const time='2026-12-26T01:00:00Z';
const row=(id,actor,action)=>[id,actor,time,JSON.stringify(action)];
const seed=()=>[[...DRIVE_HEADER],row('j1',owner,{type:'join',name:'Участник А'}),row('j2',member,{type:'join',name:'Участник Б'})];
const attr=(version,initiators)=>({type:'release-attribution',version,initiators});
const person=(actorId,label)=>({actorId,label});

test('public release notes are ordered, dated, neutral, and never include a future version',()=>{
 assert.equal(releasesThrough('0.5.40')[0].version,'0.5.40');
 assert.equal(releasesThrough('0.5.41')[0].version,'0.5.41');
 assert.equal(releasesThrough('0.5.42')[0].version,'0.5.42');
 assert.equal(releasesThrough('0.5.43')[0].version,'0.5.43');
 assert.equal(releasesThrough('0.5.44')[0].version,'0.5.44');
 assert.equal(releasesThrough('0.5.45')[0].version,'0.5.45');
 assert.deepEqual(releasesThrough('bad'),[]);
 assert.ok(releaseHistory.every(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.date)&&r.changes.length&&r.title));
 assert.ok(!JSON.stringify(releaseHistory).includes('actorId'));
 assert.equal(new Set(releaseHistory.map(r=>r.version)).size,releaseHistory.length);
});

test('release attribution accepts only small name labels and exact participant references',()=>{
 const valid=attr('0.5.40',[person(owner,'Участника А'),person(member,'Участника Б')]);
 assert.deepEqual(cleanReleaseAttribution(valid),valid);
 assert.equal(formatReleaseAttribution(valid.initiators.map(i=>i.label)),'По предложению Участника А и Участника Б');
 assert.equal(formatReleaseAttribution(['<img onerror=alert(1)>']),'');
 assert.equal(cleanReleaseAttribution(attr('0.5.40',[person(owner,'<script>')])) ,null);
 assert.equal(cleanReleaseAttribution(attr('0.5.40',[person(owner,'А'.repeat(41))])),null);
 assert.equal(cleanReleaseAttribution(attr('0.5.40',[person(owner,'А'),person(owner,'Б')])),null);
 assert.equal(cleanReleaseAttribution(attr('__proto__',[person(owner,'А')])),null);
 assert.equal(cleanReleaseAttribution({...valid,text:'private message'}),null);
 assert.deepEqual(cleanReleaseAttribution(attr('0.5.40',[])),attr('0.5.40',[]));
});

test('private release replay is owner-only, membership-scoped, deduplicated and revocable',()=>{
 const rows=seed();
 rows.push(
  row('a1',owner,attr('0.5.40',[person(owner,'Участника А')])),
  row('a2',member,attr('0.5.40',[person(member,'Участника Б')])),
  row('a3',owner,attr('0.5.39',[person(member,'Участника Б')])),
  row('a4',owner,attr('0.5.38',[person(outside,'Неучастника')])),
  row('a5',owner,attr('0.5.39',[])),
  row('a6',outside,attr('0.5.37',[person(owner,'Участника А')])),
  row('a7',owner,attr('0.5.40',[person(owner,'Участника А'),person(member,'Участника Б')])),
  row('a7',owner,attr('0.5.40',[]))
 );
 for(const actor of [owner,member]){
  const result=replayDriveRows(rows,actor);assert.deepEqual({...result.data.state.releaseAttributions},{'0.5.40':['Участника А','Участника Б']});
  assert.ok(result.applied.has('a1'));assert.ok(!result.applied.has('a2'));assert.ok(!result.applied.has('a4'));assert.ok(!result.applied.has('a6'));
  assert.ok(!JSON.stringify(result.data.state.releaseAttributions).includes('g_test-'));
 }
 const stranger=replayDriveRows(rows,outside);
 assert.equal(stranger.data.user,null);
 assert.deepEqual(stranger.data.state.releaseAttributions,{});
 assert.ok(!JSON.stringify(stranger.data.state.releaseAttributions).includes('Участника'));
});

test('browser Drive action cannot write release attribution even as owner',async()=>{
 const config={clientId:'testing.apps.googleusercontent.com',appId:'1234',apiKey:'testing-public-key'};
 for(const actor of [owner,member]){
  const c=new DriveSyncClient(config,{now:()=>Date.parse(time),storage:null,sessionStorage:null});
  c.connection={token:'synthetic',expiresAt:Date.parse(time)+60000,fileId:'synthetic-sheet',actor};
  c.read=async()=>seed();let appends=0;c.append=async()=>{appends++};
  await assert.rejects(c.request('action',attr('0.5.40',[person(owner,'Участника А')])),{code:'INVALID_ACTION'});
  assert.equal(appends,0);c.disconnect();
 }
});
