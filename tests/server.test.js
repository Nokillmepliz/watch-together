import test from 'node:test';
import assert from 'node:assert/strict';
import {openDB, createUser, createServer} from '../server.js';
test('private shared server: auth, isolated statuses, shared comments and wishes, ownership, CSRF, persistence',async()=>{
 const db=openDB(':memory:');createUser(db,'alex','Алекс','test-long-password-A',true);createUser(db,'friend','Друг','test-long-password-B');
 const server=createServer({db});await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const call=async(path,{cookie,body,origin=base}={})=>{const r=await fetch(base+'/api/'+path,{method:body?'POST':'GET',headers:{...(cookie?{Cookie:cookie}:{}),...(body?{'Content-Type':'application/json',Origin:origin}:{})},...(body?{body:JSON.stringify(body)}:{})});return {code:r.status,body:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0],fullCookie:r.headers.get('set-cookie')}};
 try{
  assert.deepEqual((await call('session')).body,{mode:'shared',user:null});
  assert.equal((await call('action',{body:{type:'wish',text:'not signed in'}})).code,401);
  assert.equal((await call('login',{body:{username:'alex',password:'wrong'}})).code,401);
  const a=await call('login',{body:{username:'alex',password:'test-long-password-A'}}),b=await call('login',{body:{username:'friend',password:'test-long-password-B'}});
  assert.equal(a.code,200);assert.equal(b.code,200);assert.match(a.fullCookie,/HttpOnly; SameSite=Strict/);
  const act=(c,body,origin)=>call('action',{cookie:c.cookie,body,origin});
  assert.equal((await act(a,{type:'status',film:'62357',status:'watched',user:'friend'})).code,200);
  assert.equal((await act(b,{type:'status',film:'62357',status:'watching'})).code,200);
  const updated=await call('session',{cookie:a.cookie});assert.equal(updated.body.state.status.alex['62357'],'watched');assert.equal(updated.body.state.status.friend['62357'],'watching');
  const written=await act(a,{type:'comment',film:'62357',text:'Комментарий',spoiler:true,user:'friend'}),comment=written.body.state.comments[0];assert.equal(comment.user,'alex');
  assert.equal((await call('session',{cookie:b.cookie})).body.state.comments[0].text,'Комментарий');
  const edit=await act(a,{type:'profile',name:'Саня',avatar:'data:image/jpeg;base64,/9j/2Q==',user:'friend'});assert.equal(edit.body.user.name,'Саня');assert.equal(edit.body.profiles.friend.name,'Друг');assert.equal(edit.body.profiles.alex.avatar,'data:image/jpeg;base64,/9j/2Q==');assert.equal(edit.body.state.comments[0].user,'alex');
  assert.equal((await act(b,{type:'delete-comment',id:comment.id})).code,403);
  const wished=await act(b,{type:'wish',text:'Дорама\nhttps://example.com'}),wish=wished.body.state.wishes[0];
  assert.equal(wish.user,'friend');assert.equal((await act(b,{type:'wish-state',id:wish.id,state:'done'})).code,403);
  assert.equal((await act(a,{type:'wish-state',id:wish.id,state:'done'})).body.state.wishes[0].state,'done');
  assert.equal((await act(a,{type:'delete-wish',id:wish.id})).code,403);
  assert.equal((await act(a,{type:'wish',text:'CSRF'},'https://evil.example')).code,403);
  assert.equal((await act(a,{type:'status',film:'unknown',status:'watched'})).code,403);
  assert.equal((await fetch(base+'/private/watch.sqlite')).status,404);
  assert.equal((await fetch(base+'/server.js')).status,404);
  const page=await fetch(base+'/');assert.match(page.headers.get('content-security-policy'),/frame-src https:\/\/www\.youtube\.com/);assert.equal(page.headers.get('referrer-policy'),'strict-origin-when-cross-origin');
  assert.equal((await fetch(base+'/trailers.js')).status,200);assert.equal((await fetch(base+'/watch-links.js')).status,200);
  assert.equal((await call('logout',{cookie:a.cookie,body:{}})).code,200);
  assert.equal((await call('session',{cookie:a.cookie})).body.user,null);
  assert.equal((await call('session',{cookie:b.cookie})).body.state.comments[0].text,'Комментарий');
 }finally{await new Promise(r=>server.close(r));db.close()}
});
