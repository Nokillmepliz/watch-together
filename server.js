/**
 * Optional private-circle backend. Static GitHub Pages remains a clearly labeled demo.
 * Node 22.13+; run locally, not publicly without TLS and operational setup.
 */
import http from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes,randomUUID,scryptSync,timingSafeEqual,createHash} from 'node:crypto';
import {readFileSync,statSync,mkdirSync} from 'node:fs';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {catalog} from './catalog.js';
import {actorWishKey,pendingActorWish} from './actor-filmography.js';
import {validAvatar,cleanClarification,cleanWishResult} from './drive-sync.js';
const root=dirname(fileURLToPath(import.meta.url));
const validUser=/^[a-z0-9_-]{2,32}$/;
const statuses=new Set(['none','want','watching','watched']);
const hash=t=>createHash('sha256').update(t).digest('hex');
const filmIds=new Set(catalog.map(x=>x.id));
const sessionAge=7*24*60*60*1000;
const staticFiles=new Set(['index.html','app.js','styles.css','catalog.js','catalog-added.js','catalog-details.js','gallery-frames.js','cast-names.js','model.js','icon.svg','tmdb-logo.svg','shared.js','drive-sync.js','feedback.js','actor-data.js','actor-index.js','actor-registry.js','actor-filmography.js','actor-credit-details.js','actor-credit-casts.js','actor-favorites.js','release-history.js','participant-data.js','series-parts.js','trailers.js','watch-links.js','watch-links-expanded.js','poster-cache.js','still-cache.js','still-cache-manifest.js','media-source-memory.js','preferences.js','presence.js']);
const MIME={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',svg:'image/svg+xml',webp:'image/webp'};
export function openDB(path){
 if(path!==':memory:')mkdirSync(dirname(resolve(path)),{recursive:true,mode:0o700});
 const db=new DatabaseSync(path);db.exec(`
 PRAGMA foreign_keys=ON;
 PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT NOT NULL, salt TEXT NOT NULL, pass TEXT NOT NULL, admin INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS statuses (user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, film TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('want','watching','watched')), PRIMARY KEY(user,film));
 CREATE TABLE IF NOT EXISTS ratings (user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, film TEXT NOT NULL, rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 10), PRIMARY KEY(user,film));
 CREATE TABLE IF NOT EXISTS comments (id TEXT PRIMARY KEY, film TEXT NOT NULL, user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, text TEXT NOT NULL, time TEXT NOT NULL, spoiler INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS notification_reads (user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, comment TEXT NOT NULL REFERENCES comments(id) ON DELETE CASCADE, PRIMARY KEY(user,comment));
 CREATE TABLE IF NOT EXISTS wishes (id TEXT PRIMARY KEY, user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, text TEXT NOT NULL, time TEXT NOT NULL, state TEXT NOT NULL CHECK(state IN ('pending','done')));
 CREATE TABLE IF NOT EXISTS wish_questions (id TEXT PRIMARY KEY, wish TEXT NOT NULL REFERENCES wishes(id) ON DELETE CASCADE, user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, text TEXT NOT NULL, time TEXT NOT NULL, candidate TEXT, url TEXT);
 CREATE TABLE IF NOT EXISTS wish_replies (id TEXT PRIMARY KEY, question TEXT NOT NULL REFERENCES wish_questions(id) ON DELETE CASCADE, user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, text TEXT NOT NULL, time TEXT NOT NULL);
 `);if(!db.prepare('PRAGMA table_info(users)').all().some(c=>c.name==='avatar'))db.exec("ALTER TABLE users ADD COLUMN avatar TEXT NOT NULL DEFAULT ''");if(!db.prepare('PRAGMA table_info(wishes)').all().some(c=>c.name==='category'))db.exec("ALTER TABLE wishes ADD COLUMN category TEXT NOT NULL DEFAULT 'film'");if(!db.prepare('PRAGMA table_info(wishes)').all().some(c=>c.name==='result'))db.exec('ALTER TABLE wishes ADD COLUMN result TEXT');return db;
}
export function createUser(db,id,name,password,admin=false){
 if(!validUser.test(id)||Object.hasOwn(Object.prototype,id)||typeof name!=='string'||!name.trim()||name.trim().length>40||typeof password!=='string'||password.length<12||password.length>256)throw Error('Use account id (a-z,0-9,_,-), display name <= 40, password >=12 characters');
 const salt=randomBytes(16).toString('hex'),pass=scryptSync(password,salt,64).toString('hex');
 db.prepare('INSERT INTO users (id,name,salt,pass,admin) VALUES (?,?,?,?,?)').run(id,name.trim(),salt,pass,admin?1:0);
}
function getUser(db,req){
 const token=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('wt_session='))?.slice(11);
 if(!token||!/^[a-f0-9]{64}$/.test(token))return null;
 return db.prepare('SELECT users.id,users.name,users.admin FROM sessions JOIN users ON sessions.user=users.id WHERE token_hash=? AND expires>?').get(hash(token),Date.now())||null;
}
function sharedData(db,user){
 const people=db.prepare('SELECT id,name,admin,avatar FROM users ORDER BY id').all(), profiles=Object.fromEntries(people.map(p=>[p.id,{name:p.name,letter:Array.from(p.name)[0].toUpperCase(),admin:!!p.admin,avatar:p.avatar}]));
 const status=Object.fromEntries(people.map(p=>[p.id,{}])),ratings=Object.fromEntries(people.map(p=>[p.id,{}]));
 for(const row of db.prepare('SELECT user,film,status FROM statuses').all())if(filmIds.has(row.film))status[row.user][row.film]=row.status;
 for(const row of db.prepare('SELECT user,film,rating FROM ratings').all())if(filmIds.has(row.film))ratings[row.user][row.film]=row.rating;
 const comments=db.prepare('SELECT * FROM comments ORDER BY time,id').all().filter(c=>filmIds.has(c.film)).map(c=>({...c,spoiler:!!c.spoiler}));
 const wishes=db.prepare('SELECT * FROM wishes ORDER BY time DESC,id DESC').all().map(({result,...w})=>{
   let outcome;try{const saved=JSON.parse(result||'null');const clean=cleanWishResult(saved);if(clean)outcome={...clean,time:saved.time}}catch{}
   return {...w,clarifications:[],...(outcome&&w.state==='done'&&w.category!=='feedback'?{result:outcome}:{})};
 });
 const byWish=new Map(wishes.map(w=>[w.id,w])),byQuestion=new Map();
 for(const q of db.prepare('SELECT * FROM wish_questions ORDER BY rowid').all()){
   const question={id:q.id,user:q.user,time:q.time,text:q.text,...(q.candidate?{candidate:q.candidate}:{}),...(q.url?{url:q.url}:{}),replies:[]};
   byWish.get(q.wish)?.clarifications.push(question);byQuestion.set(q.id,question);
 }
 for(const r of db.prepare('SELECT * FROM wish_replies ORDER BY rowid').all())byQuestion.get(r.question)?.replies.push({id:r.id,user:r.user,text:r.text,time:r.time});
 const notificationReads=db.prepare('SELECT comment FROM notification_reads WHERE user=? ORDER BY rowid').all(user.id).map(r=>r.comment);
 return {mode:'shared',user:{id:user.id,name:profiles[user.id].name,admin:profiles[user.id].admin},profiles,state:{version:1,profile:user.id,status,ratings,comments,wishes,notificationReads}};
}
function json(res,code,body,headers={}){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers});res.end(JSON.stringify(body))}
function readJSON(req){return new Promise((ok,fail)=>{let buf=[];let n=0;req.on('data',c=>{n+=c.length;if(n>16000){fail(Error('request too large'));req.destroy()}else buf.push(c)});req.on('end',()=>{try{ok(JSON.parse(Buffer.concat(buf).toString('utf8')))}catch{fail(Error('invalid JSON'))}});req.on('error',fail)})}
function applyAction(db,user,body){
 const {type,film,id}=body||{},text=typeof body?.text==='string'?body.text.trim():'',now=new Date().toISOString();
 if(type==='profile'&&typeof body.name==='string'&&body.name.trim()&&body.name.trim().length<=40&&validAvatar(body.avatar)){
   db.prepare('UPDATE users SET name=?,avatar=? WHERE id=?').run(body.name.trim(),body.avatar,user.id);
 }else if(type==='rename'&&typeof body.name==='string'&&body.name.trim()&&body.name.trim().length<=40){
   db.prepare('UPDATE users SET name=? WHERE id=?').run(body.name.trim(),user.id);
 }else if(type==='status'&&filmIds.has(film)&&statuses.has(body.status)){
   if(body.status==='none')db.prepare('DELETE FROM statuses WHERE user=? AND film=?').run(user.id,film);
   else db.prepare('INSERT INTO statuses(user,film,status) VALUES(?,?,?) ON CONFLICT(user,film) DO UPDATE SET status=excluded.status').run(user.id,film,body.status);
 }else if(type==='rating'&&filmIds.has(film)&&Number.isInteger(body.rating)&&body.rating>=0&&body.rating<=10){
   if(body.rating===0)db.prepare('DELETE FROM ratings WHERE user=? AND film=?').run(user.id,film);
   else db.prepare('INSERT INTO ratings(user,film,rating) VALUES(?,?,?) ON CONFLICT(user,film) DO UPDATE SET rating=excluded.rating').run(user.id,film,body.rating);
 }else if(type==='comment'&&filmIds.has(film)&&text&&text.length<=1500){
   db.prepare('INSERT INTO comments VALUES(?,?,?,?,?,?)').run(randomUUID(),film,user.id,text,now,body.spoiler===true?1:0);
 }else if(type==='notification-read'&&typeof id==='string'){
   if(!db.prepare('SELECT id FROM comments WHERE id=? AND user<>?').get(id,user.id))return false;
   db.prepare('INSERT OR IGNORE INTO notification_reads(user,comment) VALUES (?,?)').run(user.id,id);
 }else if(['wish','feedback'].includes(type)&&text&&text.length<=2000){
   if(type==='wish'&&actorWishKey(text)&&pendingActorWish(db.prepare("SELECT text,state,category FROM wishes WHERE state='pending' AND category='film'").all(),actorWishKey(text)))return true;
   db.prepare('INSERT INTO wishes (id,user,text,time,state,category) VALUES(?,?,?,?,?,?)').run(randomUUID(),user.id,text,now,'pending',type==='feedback'?'feedback':'film');
 }else if(type==='delete-comment'&&typeof id==='string'){
   return !!db.prepare('DELETE FROM comments WHERE id=? AND user=?').run(id,user.id).changes;
 }else if(type==='delete-wish'&&typeof id==='string'){
   return !!db.prepare('DELETE FROM wishes WHERE id=? AND user=?').run(id,user.id).changes;
 }else if(type==='wish-clarify'||type==='wish-reply'){
   const action=cleanClarification(body);if(!action||!db.prepare("SELECT id FROM wishes WHERE id=? AND state='pending'").get(id))return false;
   if(type==='wish-clarify'){
     if(!user.admin)return false;
     db.prepare('INSERT INTO wish_questions VALUES(?,?,?,?,?,?,?)').run(randomUUID(),id,user.id,action.text,now,action.candidate||null,action.url||null);
   }else{
     const q=db.prepare('SELECT id FROM wish_questions WHERE wish=? ORDER BY rowid DESC LIMIT 1').get(id);
     if(!q||q.id!==action.question)return false;
     db.prepare('INSERT INTO wish_replies VALUES(?,?,?,?,?)').run(randomUUID(),q.id,user.id,action.text,now);
   }
 }else if(type==='wish-state'&&user.admin&&typeof id==='string'&&['pending','done'].includes(body.state)){
   const w=db.prepare('SELECT category FROM wishes WHERE id=?').get(id);if(!w)return false;
   let result=null;if(body.result!==undefined){const clean=cleanWishResult(body.result,filmIds);if(body.state!=='done'||w.category==='feedback'||!clean)return false;result=JSON.stringify({...clean,time:now})}
   return !!db.prepare('UPDATE wishes SET state=?,result=? WHERE id=?').run(body.state,result,id).changes;
 }else return false;
 return true;
}
export function createServer({db,secure=false,origin=null}){
 const failures=new Map();
 // Prevent unbounded memory on a long-running small-circle host.
 function allowLogin(key){const now=Date.now();if(failures.size>1000)for(const [k,v] of failures)if(v.until<now)failures.delete(k);const v=failures.get(key);return !v||v.until<now||v.count<8}
 function recordFailure(key){const now=Date.now();let v=failures.get(key);if(!v||v.until<now)v={count:0,until:now+10*60*1000};v.count++;failures.set(key,v)}
 return http.createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,'http://localhost'),path=url.pathname,method=req.method;
   if(path.startsWith('/api/')){
    if(method==='POST'){
      const expected=origin||(secure?'https://':'http://')+req.headers.host;
      if(req.headers.origin!==expected||!req.headers['content-type']?.startsWith('application/json'))return json(res,403,{error:'Запрос не разрешён'});
    }
    const user=getUser(db,req);
    if(path==='/api/session'&&method==='GET')return json(res,200,user?sharedData(db,user):{mode:'shared',user:null});
    if(path==='/api/login'&&method==='POST'){
      const addr=req.socket.remoteAddress||'unknown';if(!allowLogin(addr))return json(res,429,{error:'Слишком много попыток. Попробуйте позже.'});
      const {username,password}=await readJSON(req);
      const row=typeof username==='string'&&validUser.test(username)?db.prepare('SELECT * FROM users WHERE id=?').get(username):null;
      const valid=typeof password==='string'&&password.length<=256;const computed=scryptSync(valid?password:'invalid',row?.salt||'0'.repeat(32),64);
      if(!row||!valid||!timingSafeEqual(computed,Buffer.from(row.pass,'hex'))){recordFailure(addr);return json(res,401,{error:'Неверные данные входа'})}
      failures.delete(addr);const token=randomBytes(32).toString('hex');db.prepare('DELETE FROM sessions WHERE expires<=?').run(Date.now());db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(token),row.id,Date.now()+sessionAge);
      return json(res,200,sharedData(db,row),{'Set-Cookie':'wt_session='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+Math.floor(sessionAge/1000)+(secure?'; Secure':'')});
    }
    if(!user)return json(res,401,{error:'Войдите в аккаунт'});
    if(path==='/api/logout'&&method==='POST'){
      const token=(req.headers.cookie||'').match(/(?:^|;\s*)wt_session=([a-f0-9]{64})(?:;|$)/)?.[1];if(token)db.prepare('DELETE FROM sessions WHERE token_hash=?').run(hash(token));
      return json(res,200,{mode:'shared',user:null},{'Set-Cookie':'wt_session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0'+(secure?'; Secure':'')});
    }
    if(path==='/api/action'&&method==='POST'){
      const body=await readJSON(req);
      if(!applyAction(db,user,body))return json(res,403,{error:'Недопустимое действие или нет прав'});
      return json(res,200,sharedData(db,user));
    }
    return json(res,404,{error:'Нет такого адреса'});
   }
   if(!['GET','HEAD'].includes(method)){res.writeHead(405);res.end();return}
   const file=path==='/'?'index.html':path.slice(1);
   if(!staticFiles.has(file)&&!/^actor-profiles\/(?:[0-9]{1,20}|kofic-[0-9]{1,20})\.js$/.test(file)&&!/^assets\/\d+-(poster(?:-large)?|backdrop(?:-large|-uhd)?|still-\d+(?:-full|-large|-uhd)?)\.webp$/.test(file)){res.writeHead(404);res.end('Not found');return}
   const full=join(root,file),data=readFileSync(full);
   // Only the image worker needs CORS connections to these public media origins;
   // the app's auth/API/document CSP stays unchanged. Exact URLs remain in its manifest.
   const workerConnect=file==='poster-cache.js'?" https://image.tmdb.org https://static.tvmaze.com https://images.plex.tv https://0.soompi.io https://1.vikiplatform.com https://dnm.nflximg.net https://talkimg.imbc.com https://is1-ssl.mzstatic.com https://occ-0-3428-41.1.nflxso.net https://disney.images.edge.bamgrid.com":"";
   res.writeHead(200,{'Content-Type':MIME[file.split('.').at(-1)],'Content-Length':statSync(full).size,'Cache-Control':file.startsWith('assets/')?'public, max-age=86400':'no-cache','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; img-src 'self' https: blob: data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'"+workerConnect+"; frame-src https://www.youtube.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",'Referrer-Policy':'strict-origin-when-cross-origin'});res.end(method==='HEAD'?undefined:data);
  }catch(error){if(!res.headersSent&&!res.destroyed)json(res,400,{error:'Не удалось обработать запрос'});else res.end()}
 });
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const db=openDB(process.env.WATCH_DB||join(root,'private','watch.sqlite'));
 if(process.argv[2]==='add-user'){
  createUser(db,process.argv[3],process.argv[4],process.env.WATCH_USER_PASSWORD,process.argv[5]==='--admin');
  console.log('User created:',process.argv[3]);db.close();
 }else{
  const host=process.env.WATCH_HOST||'127.0.0.1',port=Number(process.env.PORT||8000),secure=process.env.WATCH_SECURE_COOKIE==='1',origin=process.env.WATCH_ORIGIN||null;
  if(host!=='127.0.0.1'&&host!=='localhost'&&(!secure||!origin?.startsWith('https://')))throw Error('Remote binding requires HTTPS reverse proxy, WATCH_SECURE_COOKIE=1 and a fixed HTTPS WATCH_ORIGIN');
  createServer({db,secure,origin}).listen(port,host,()=>console.log('Watch Together listening on '+host+':'+port));
 }
}
