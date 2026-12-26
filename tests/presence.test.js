import test from 'node:test';
import assert from 'node:assert/strict';
import {PRESENCE_HEADER,PresenceClient,parsePresence,PRESENCE_TTL_MS} from '../presence.js';
const ids=['g_1','g_2'];
let now=1_800_000_000_000;
const initial=()=>[[...PRESENCE_HEADER],[ids[0],false,0],[ids[1],false,0]];
function fixture(){
 let rows=null,calls=[];
 const local=new Map(),storage={getItem:k=>local.get(k),setItem:(k,v)=>local.set(k,v),removeItem:k=>local.delete(k)};
 function member(i){
  const c={actor:ids[i],fileId:'fake',token:'fake-'+i};
  const d={connection:c,connected:true,connecting:false,last:{data:{user:{id:ids[i]},profiles:{[ids[0]]:{admin:true},[ids[1]]:{admin:false}}}},requireConnection(){if(!this.connected)throw Error('offline');return this.connection},
  async api(url,token,options={}){calls.push([i,url,options.method]);if(url.includes('?fields='))return {sheets:rows?[{properties:{title:'Presence'}}]:[]};
   if(url.includes(':batchUpdate')){assert.equal(options.method,'POST');assert.equal(rows,null);rows=initial();return {}}
   const r=decodeURIComponent(url.split('/values/')[1].split('?')[0]);
   assert.ok(rows);
   if(!options.method)return {values:structuredClone(rows)};
   const payload=JSON.parse(options.body);const index=Number(r.match(/[23]$/)[0])-1;
   assert.equal(index,i+1,'never write other member row');
   if(r.includes('B'))rows[index].splice(1,2,...payload.values[0]);else rows[index][2]=payload.values[0][0];return {}
  }};
  return {d,p:new PresenceClient(d,{now:()=>now,storage})};
 }
 return {members:[member(0),member(1)],rows:()=>rows,calls,member}
}
test('missing and nonconsenting private members create no presence data',async()=>{
 const f=fixture(),{p,d}=f.members[0];
 assert.deepEqual(await p.heartbeat(),{exists:false,own:false,other:'unknown'});
 assert.equal(f.rows(),null);assert.ok(f.calls.every(c=>!c[2]));
 d.connected=false;await assert.rejects(p.heartbeat());assert.equal(f.calls.length,1);
});
test('mutual consent, visibility and expiration; revocation cannot be undone by stale tabs',async()=>{
 const f=fixture(),[a,b]=f.members,tab=f.member(0);
 assert.equal((await a.p.consent(true)).other,'unknown');
 assert.equal((await b.p.consent(true)).other,'online');
 assert.equal((await a.p.read()).other,'online');
 assert.equal(f.rows().length,3);assert.equal(f.rows()[1][2],now+PRESENCE_TTL_MS);
 let writes=f.calls.filter(c=>c[2]==='PUT').length;
 await tab.p.heartbeat();assert.equal(f.calls.filter(c=>c[2]==='PUT').length,writes);
 now+=55000;await tab.p.heartbeat(()=>false);assert.equal(f.calls.filter(c=>c[2]==='PUT').length,writes);
 await tab.p.heartbeat();assert.equal(f.calls.filter(c=>c[2]==='PUT').length,writes+1);
 now+=56000;assert.equal((await a.p.read()).other,'offline');assert.equal((await b.p.read()).other,'online');
 assert.equal((await a.p.consent(false)).own,false);
 assert.equal((await b.p.read()).other,'unknown');
 await tab.p.heartbeat();assert.equal(f.rows()[1][1],false);assert.equal(f.rows()[1][2],0);
});
test('invalid headers, wrong members and implausible timestamps are never promoted to online',()=>{
 const rows=initial();rows[1][1]=true;rows[1][2]=now+1e8;
 assert.equal(parsePresence(rows,ids,now)[0].status,'unknown');
 rows[1][0]='g_else';assert.throws(()=>parsePresence(rows,ids,now));rows[0]=[];assert.throws(()=>parsePresence(rows,ids,now))
});
