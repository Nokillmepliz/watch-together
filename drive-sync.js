import {actorWishKey,pendingActorWish} from './actor-filmography.js?v=0.5.102';
import {cleanFavoriteAction,normalizeFavoriteIds} from './actor-favorites.js?v=0.5.102';
import {cleanReleaseAttribution} from './release-history.js?v=0.5.42';
import {FEEDBACK_ATTACHMENT_TAB,MAX_ATTACHMENT_BYTES,attachmentName,cleanFeedbackAction,cleanAttachments,attachmentRows,appendedAttachmentStart,decodeAttachment,feedbackAttachmentRefs} from './feedback.js?v=0.5.27';
// Browser-only private shared mode. Google Drive ACLs restrict the spreadsheet
// to trusted participants; the event log is not a security boundary between editors.
export const DRIVE_SCOPE='https://www.googleapis.com/auth/drive.file';
export const DRIVE_HEADER=Object.freeze(['watch-together-v1','actor','time','event']);
const SHEET_RANGE="'WatchTogether'!A:D";
const REMEMBERED='watch-together-drive-v1';
export const TAB_SESSION_KEY='watch-together-google-tab-v1';
const STATUSES=new Set(['none','want','watching','watched']);
const ID=/^[A-Za-z0-9_-]{1,128}$/;
const ACTOR=/^g_[A-Za-z0-9_-]{1,128}$/;
const FILM=/^\d{1,20}$/;
const EVENT_ID=/^[A-Za-z0-9_-]{1,128}$/;
const sheetMime='application/vnd.google-apps.spreadsheet';

export class DriveSyncError extends Error{
  constructor(code,message,cause){super(message,{cause});this.name='DriveSyncError';this.code=code}
}
const problem=(code,message,cause)=>new DriveSyncError(code,message,cause);
const textField=(v,max)=>typeof v==='string'&&v.trim()&&v.trim().length<=max?v.trim():null;
export const validAvatar=value=>typeof value==='string'&&value.length<=11000&&(value===''||/^data:image\/(?:webp|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(value));
// Clarification metadata is plain text plus an optional HTTPS source; never interpret it as instructions.
export function cleanClarification(body){
  if(!['wish-clarify','wish-reply'].includes(body?.type)||typeof body.id!=='string'||!EVENT_ID.test(body.id))return null;
  const text=textField(body.text,2000);if(!text)return null;
  if(body.type==='wish-reply'){
    if(typeof body.question!=='string'||!EVENT_ID.test(body.question))return null;
    return {type:body.type,id:body.id,question:body.question,text};
  }
  const action={type:body.type,id:body.id,text};
  if(body.followup!==undefined){if(typeof body.followup!=='string'||!EVENT_ID.test(body.followup))return null;action.followup=body.followup}
  if(body.url!==undefined&&body.url!==''){
    if(typeof body.url!=='string'||body.url.length>2048)return null;
    try{const u=new URL(body.url);if(u.protocol!=='https:'||u.username||u.password)return null;action.url=u.href}catch{return null}
  }
  if(body.candidate!==undefined&&body.candidate!==''){
    const candidate=textField(body.candidate,200);if(!candidate)return null;action.candidate=candidate;
  }
  return action;
}
// Completion carries only catalog IDs, never a private URL or arbitrary HTML.
export function cleanWishResult(value,filmIds=null){
 if(!value||typeof value!=='object'||!Array.isArray(value.added)||!Array.isArray(value.existing))return null;
 const all=[...value.added,...value.existing];if(!all.length||all.length>30||all.some(id=>typeof id!=='string'||!FILM.test(id)||(filmIds&&!filmIds.has(id))))return null;
 if(new Set(all).size!==all.length)return null;
 return {added:[...value.added],existing:[...value.existing]};
}
const validTime=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
const cleanAction=(body,filmIds)=>{
  const film=typeof body?.film==='string'&&FILM.test(body.film)&&(!filmIds||filmIds.has(body.film))?body.film:null;
  if(body?.type==='profile'){const name=textField(body.name,40);return name&&validAvatar(body.avatar)?{type:'profile',name,avatar:body.avatar}:null}
  if(['join','rename'].includes(body?.type)){const name=textField(body.name,40);return name?{type:body.type,name}:null}
  if(body?.type==='status'&&film&&STATUSES.has(body.status))return {type:'status',film,status:body.status};
  if(body?.type==='actor-favorite')return cleanFavoriteAction(body);
  if(body?.type==='release-attribution')return cleanReleaseAttribution(body);
  if(body?.type==='rating'&&film&&Number.isInteger(body.rating)&&body.rating>=0&&body.rating<=10)return {type:'rating',film,rating:body.rating};
  if(body?.type==='comment'&&film){const text=textField(body.text,1500);return text?{type:'comment',film,text,spoiler:body.spoiler===true}:null}
  if(body?.type==='wish'){const text=textField(body.text,2000);return text?{type:body.type,text}:null}
  if(['feedback','feedback-reply','feedback-answer'].includes(body?.type))return cleanFeedbackAction(body);
  if(body?.type==='wish-followup'&&typeof body.id==='string'&&EVENT_ID.test(body.id)){const text=textField(body.text,2000);return text?{type:body.type,id:body.id,text}:null}
  if(['delete-comment','delete-wish','notification-read'].includes(body?.type)&&typeof body.id==='string'&&EVENT_ID.test(body.id))return {type:body.type,id:body.id};
  if(body?.type==='wish-state'&&typeof body.id==='string'&&EVENT_ID.test(body.id)&&['pending','done'].includes(body.state)){
    const action={type:'wish-state',id:body.id,state:body.state};
    if(body.followup!==undefined){if(typeof body.followup!=='string'||!EVENT_ID.test(body.followup))return null;action.followup=body.followup}
    if(body.result!==undefined){const result=cleanWishResult(body.result);if(body.state!=='done'||!result)return null;action.result=result}
    return action;
  }
  if(['wish-clarify','wish-reply'].includes(body?.type))return cleanClarification(body);
  return null;
};
function parseRow(row,filmIds){
  if(!Array.isArray(row)||row.length!==4)return null;
  const [id,actor,time,raw]=row;
  if(typeof id!=='string'||!EVENT_ID.test(id)||typeof actor!=='string'||!ACTOR.test(actor)||!validTime(time)||typeof raw!=='string'||raw.length>14000)return null;
  let action;try{action=cleanAction(JSON.parse(raw),filmIds)}catch{return null}
  return action?{id,actor,time,action}:null;
}
function encodeEvent(op){return [op.id,op.actor,op.time,JSON.stringify(op.action)]}
function matchingHeader(rows){return Array.isArray(rows?.[0])&&DRIVE_HEADER.every((value,index)=>rows[0][index]===value)}

// Preserve each previous verified result before the next request starts.
// Completion ID stays in history, but only the current result can notify.
function archiveWishResult(wish){
 if(wish.category==='feedback'||!wish.result)return;
 const history=wish.pastResults??=[];
 history.push({...wish.result,completionId:wish.completion?.id,order:wish.resultOrder??0});
}
const currentFollowup=(wish,action)=>action.followup===undefined||wish.followups?.at(-1)?.id===action.followup;
const activeQuestion=wish=>{const q=wish.clarifications?.at(-1);return q&&q.id!==wish.followups?.at(-1)?.afterQuestion?q:null};

/** Deterministically replay append order, deduping duplicate operation IDs.
 * Timestamps are for display only; they never decide operation order.
 * Invalid data is ignored; the first two distinct joined accounts are members.
 */
export function replayDriveRows(rows,actor,filmIds=null){
  if(!matchingHeader(rows))throw problem('WRONG_SHEET','Это не таблица «Смотрим вместе»: проверьте вкладку WatchTogether и первую строку.');
  const profiles={},status={},ratings={},comments=[],wishes=[],favoriteActors=new Set(),releaseAttributions=Object.create(null),notificationReads=new Set(),seen=new Set(),applied=new Set();
  let order=0;
  for(const row of rows.slice(1)){
    order++;const op=parseRow(row,filmIds);if(!op||seen.has(op.id))continue;
    seen.add(op.id);
    const {id,actor:who,time,action:a}=op;
    if(a.type==='join'){
      if(!Object.hasOwn(profiles,who)&&Object.keys(profiles).length<2){
        profiles[who]={name:a.name,letter:Array.from(a.name)[0].toLocaleUpperCase('ru'),admin:Object.keys(profiles).length===0};
        status[who]={};ratings[who]={};applied.add(id);
        // Joining establishes the notification baseline from the shared event order,
        // not device clocks. Existing comments stay visible but are not new alerts.
        if(who===actor)for(const comment of comments)if(comment.user!==actor)notificationReads.add(comment.id);
      }
      continue;
    }
    if(!Object.hasOwn(profiles,who))continue;
    if(a.type==='rename'||a.type==='profile'){
      profiles[who].name=a.name;profiles[who].letter=Array.from(a.name)[0].toLocaleUpperCase('ru');if(a.type==='profile')profiles[who].avatar=a.avatar;
    }else if(a.type==='status'){
      if(a.status==='none')delete status[who][a.film];else status[who][a.film]=a.status;
    }else if(a.type==='actor-favorite'){
      // Do not return another member's preferences in the replayed UI state.
      // The spreadsheet remains readable by trusted editors under its Drive ACL.
      if(who===actor){if(a.favorite)favoriteActors.add(a.actorId);else favoriteActors.delete(a.actorId)}
    }else if(a.type==='release-attribution'){
      // Owner-only private connector events. Only already-joined members may be
      // credited; order is append order and an empty array revokes attribution.
      if(!profiles[who].admin||a.initiators.some(x=>!Object.hasOwn(profiles,x.actorId)))continue;
      if(a.initiators.length)releaseAttributions[a.version]=a.initiators.map(x=>x.label);
      else delete releaseAttributions[a.version];
    }else if(a.type==='rating'){
      if(a.rating===0)delete ratings[who][a.film];else ratings[who][a.film]=a.rating;
    }else if(a.type==='comment'){
      comments.push({id,film:a.film,user:who,text:a.text,time,spoiler:a.spoiler});
    }else if(a.type==='notification-read'){
      if(!comments.some(c=>c.id===a.id&&c.user!==who)&&!wishes.some(w=>w.user===who&&(w.category==='feedback'?w.messages?.some(m=>m.id===a.id&&m.author==='assistant'):w.state==='done'&&w.result&&w.completion?.id===a.id)))continue;
      if(who===actor)notificationReads.add(a.id);
    }else if(a.type==='wish'||a.type==='feedback'){
      // Concurrent one-click requests for the exact same work are logically idempotent.
      if(a.type==='wish'&&pendingActorWish(wishes,actorWishKey(a.text))){applied.add(id);continue}
      wishes.unshift({id,user:who,text:a.text,time,state:'pending',clarifications:[],...(a.type==='feedback'?{category:'feedback',feedbackStatus:'new',subject:a.subject||'',attachments:a.attachments||[],messages:[]}:{})});
    }else if(a.type==='wish-followup'){
      const wish=wishes.find(w=>w.id===a.id&&w.category!=='feedback');
      if(!wish||(wish.user!==who&&!profiles[who].admin))continue;
      if(wish.state==='done')archiveWishResult(wish);
      wish.state='pending';delete wish.result;delete wish.resultOrder;delete wish.completion;
      (wish.followups??=[]).push({id,user:who,time,text:a.text,order,afterQuestion:wish.clarifications?.at(-1)?.id||null});
    }else if(a.type==='feedback-reply'||a.type==='feedback-answer'){
      const wish=wishes.find(w=>w.id===a.id&&w.category==='feedback');if(!wish)continue;
      if(a.type==='feedback-reply'){
        if(wish.user!==who)continue;
        wish.feedbackStatus='new';wish.state='pending';
      }else{
        if(!profiles[who].admin)continue;
        wish.feedbackStatus=a.status;wish.state=['done','declined'].includes(a.status)?'done':'pending';
      }
      wish.messages.push({id,user:who,author:a.type==='feedback-answer'?'assistant':'visitor',time,text:a.text,attachments:a.attachments||[],...(a.status?{status:a.status}:{}),...(a.link?{link:a.link}:{})});
    }else if(a.type==='delete-comment'||a.type==='delete-wish'){
      const list=a.type==='delete-comment'?comments:wishes;const i=list.findIndex(x=>x.id===a.id&&x.user===who);
      if(i<0)continue;list.splice(i,1);
    }else if(a.type==='wish-clarify'||a.type==='wish-reply'){
      const wish=wishes.find(x=>x.id===a.id&&x.state==='pending');if(!wish||(wish.category==='feedback'&&wish.user!==who&&!profiles[who].admin))continue;
      if(a.type==='wish-clarify'){
        if(!profiles[who].admin||!currentFollowup(wish,a))continue;
        wish.clarifications.push({id,user:who,time,text:a.text,...(a.candidate?{candidate:a.candidate}:{}),...(a.url?{url:a.url}:{}),replies:[]});
        if(wish.category!=='feedback')(wish.questionOrder??=[]).push({id,order});
      }else{
        const q=activeQuestion(wish);if(!q||q.id!==a.question)continue;
        q.replies.push({id,user:who,time,text:a.text});
      }
    }else if(a.type==='wish-state'){
      if(!profiles[who].admin)continue;const wish=wishes.find(x=>x.id===a.id);if(!wish||a.result&&wish.category==='feedback'||!currentFollowup(wish,a))continue;
      // An actual result creates one completion identity per closed lifecycle.
      // Repeated done rows can update the result, but cannot create new alerts.
      if(a.result&&!wish.completion)wish.completion={id,time};
      if(a.state==='pending'){archiveWishResult(wish);delete wish.completion}
      wish.state=a.state;if(wish.category==='feedback')wish.feedbackStatus=a.state==='done'?'done':'new';if(a.result){wish.result={...a.result,time};wish.resultOrder=order}else{delete wish.result;delete wish.resultOrder}
    }
    applied.add(id);
  }
  const member=Object.hasOwn(profiles,actor)?profiles[actor]:null;
  // Feedback is visible through this application only to its author and the joined owner.
  // Google Sheets editors still have access to raw rows; this is not a storage ACL.
  const visibleWishes=wishes.filter(w=>w.category!=='feedback'||(member&&(member.admin||w.user===actor)));
  return {data:{mode:'shared',user:member?{id:actor,name:member.name,admin:member.admin}:null,profiles,state:{version:1,profile:actor,status,ratings,comments,wishes:visibleWishes,favoriteActorIds:member?normalizeFavoriteIds([...favoriteActors]):[],releaseAttributions:member?releaseAttributions:{},notificationReads:[...notificationReads].filter(id=>comments.some(c=>c.id===id)||visibleWishes.some(w=>w.messages?.some(m=>m.id===id&&m.author==='assistant')||w.completion?.id===id))}},seen,applied};
}
function allowed(action,data){
  if(!data.user||!action||action.type==='join')return false;
  const {state,user}=data;
  if(action.type==='notification-read')return state.comments.some(c=>c.id===action.id&&c.user!==user.id)||state.wishes.some(w=>w.user===user.id&&(w.category==='feedback'?w.messages?.some(m=>m.id===action.id&&m.author==='assistant'):w.state==='done'&&w.result&&w.completion?.id===action.id));
  if(action.type==='release-attribution')return false; // only the owner-approved private connector may append
  if(action.type==='feedback-answer')return false; // only the configured assistant writes these through the private connector
  if(action.type==='feedback-reply')return state.wishes.some(w=>w.id===action.id&&w.category==='feedback'&&w.user===user.id);
  if(action.type==='delete-comment')return state.comments.some(c=>c.id===action.id&&c.user===user.id);
  if(action.type==='delete-wish')return state.wishes.some(w=>w.id===action.id&&w.user===user.id);
  if(action.type==='wish-followup')return state.wishes.some(w=>w.id===action.id&&w.category!=='feedback'&&(w.user===user.id||user.admin));
  if(action.type==='wish-clarify')return user.admin&&state.wishes.some(w=>w.id===action.id&&w.state==='pending'&&currentFollowup(w,action));
  if(action.type==='wish-reply')return state.wishes.some(w=>w.id===action.id&&w.state==='pending'&&(w.category!=='feedback'||w.user===user.id||user.admin)&&activeQuestion(w)?.id===action.question);
  if(action.type==='wish-state')return user.admin&&state.wishes.some(w=>w.id===action.id&&(!action.result||w.category!=='feedback')&&currentFollowup(w,action));
  return true;
}
export function driveConfigured(config={}){
  return typeof config.clientId==='string'&&/^[\w.-]+\.apps\.googleusercontent\.com$/.test(config.clientId)&&typeof config.apiKey==='string'&&config.apiKey.length>12&&/^\d+$/.test(String(config.appId||''));
}
function readRemembered(storage){try{return JSON.parse(storage?.getItem(REMEMBERED))||{}}catch{return {}}}
function remember(storage,value){try{storage?.setItem(REMEMBERED,JSON.stringify(value))}catch{}}
function script(url,available){
  if(available())return Promise.resolve();
  return new Promise((resolve,reject)=>{
    const el=document.createElement('script');el.src=url;el.async=true;
    el.onload=()=>available()?resolve():reject(problem('LIBRARY','Не удалось загрузить Google API.'));
    el.onerror=()=>reject(problem('LIBRARY','Не удалось загрузить Google API. Проверьте подключение.'));
    document.head.append(el);
  });
}
let googleReady;
export async function prepareGoogleDrive(){
  if(!googleReady)googleReady=Promise.all([
    script('https://accounts.google.com/gsi/client',()=>!!globalThis.google?.accounts?.oauth2),
    script('https://apis.google.com/js/api.js',()=>!!globalThis.gapi)
  ]).then(()=>new Promise((resolve,reject)=>{
    globalThis.gapi.load('picker',{callback:resolve,onerror:()=>reject(problem('LIBRARY','Google Picker недоступен.')),timeout:15000,ontimeout:()=>reject(problem('LIBRARY','Google Picker не загрузился.'))});
  })).catch(error=>{googleReady=null;throw error});
  return googleReady;
}
function acquireToken(config,hint,chooseAccount){
  // Call synchronously from a user-driven event; preload libraries with prepare().
  return new Promise((resolve,reject)=>{
    const oauth=globalThis.google?.accounts?.oauth2;
    if(!oauth){reject(problem('LIBRARY','Сначала загрузите Google API.'));return}
    const client=oauth.initTokenClient({
      client_id:config.clientId,scope:'openid '+DRIVE_SCOPE,include_granted_scopes:false,
      ...(hint&&!chooseAccount?{login_hint:hint}:{}),
      callback:r=>{
        if(r?.error||!r?.access_token){reject(problem('AUTH_REQUIRED','Не удалось войти в Google.'));return}
        if(!oauth.hasGrantedAllScopes(r,DRIVE_SCOPE)){reject(problem('PERMISSION','Нужно разрешить доступ к выбранной таблице.'));return}
        resolve({token:r.access_token,expiresIn:Number(r.expires_in)||3600});
      },
      error_callback:()=>reject(problem('AUTH_REQUIRED','Окно входа Google закрыто или не открылось.'))
    });
    client.requestAccessToken({prompt:chooseAccount||!hint?'select_account':''});
  });
}
function pickSheet(config,token){
  return new Promise((resolve,reject)=>{
    const p=globalThis.google?.picker;if(!p){reject(problem('LIBRARY','Google Picker не загружен.'));return}
    const view=new p.DocsView(p.ViewId.SPREADSHEETS);view.setMimeTypes(sheetMime);
    const picker=new p.PickerBuilder().addView(view)
      .setDeveloperKey(config.apiKey).setAppId(String(config.appId)).setOAuthToken(token)
      .setCallback(data=>{
        if(data.action===p.Action.PICKED){
          const id=data.docs?.[0]?.id;if(typeof id==='string'&&ID.test(id)){resolve(id);return}
          reject(problem('WRONG_SHEET','Не удалось определить выбранную таблицу.'));
        }else if(data.action===p.Action.CANCEL)reject(problem('CANCELED','Выбор таблицы отменён.'));
      }).build();
    picker.setVisible(true);
  });
}
function apiError(status){
  if(status===401)return problem('AUTH_REQUIRED','Срок входа в Google истёк. Подключитесь снова.');
  if(status===403)return problem('PERMISSION','Нет разрешения на таблицу или сохранение изменений.');
  if(status===404)return problem('NOT_FOUND','Таблица не найдена или больше недоступна.');
  if(status===429)return problem('RATE_LIMIT','Слишком много запросов к Google. Попробуйте чуть позже.');
  if(status>=500)return problem('TEMPORARY','Google временно недоступен. Попробуйте чуть позже.');
  return problem('API','Google не принял запрос ('+status+').');
}
const uncertain=error=>['NETWORK','TEMPORARY','RESPONSE'].includes(error?.code);

const PRIVATE_LINKS_RANGE="'PrivateLinks'!A:E";
const PRIVATE_ICONS_RANGE="'PrivateLinkIcons'!A:B";
export function validPrivateIcon(value){
 if(typeof value!=='string'||value.length>16000||!/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+={0,2}$/.test(value))return false;
 try{
  const header=atob(value.slice('data:image/png;base64,'.length,'data:image/png;base64,'.length+32));
  if(header.length<24||header.slice(12,16)!=='IHDR')return false;
  const dimension=i=>header.charCodeAt(i)*16777216+header.charCodeAt(i+1)*65536+header.charCodeAt(i+2)*256+header.charCodeAt(i+3);
  return dimension(16)>0&&dimension(16)<=256&&dimension(20)>0&&dimension(20)<=256;
 }catch{return false}
}
export function parsePrivateIcons(rows){
 const icons=Object.create(null);
 if(!Array.isArray(rows)||JSON.stringify(rows[0])!==JSON.stringify(['label','icon_png']))return icons;
 for(const row of rows.slice(1,65)){
  if(!Array.isArray(row))continue;
  const label=textField(row[0],80),icon=row[1];
  if(label&&validPrivateIcon(icon)&&!Object.hasOwn(icons,label))icons[label]=icon;
 }
 return icons;
}

export function parsePrivateLinks(rows,filmIds=null){
 const links=Object.create(null);
 if(!Array.isArray(rows)||JSON.stringify(rows[0])!==JSON.stringify(['film_id','label','url','note','season']))return links;
 for(const row of rows.slice(1)){
  if(!Array.isArray(row))continue;
  const [rawId,rawLabel,rawUrl,rawNote,rawSeason]=row,id=String(rawId??''),label=textField(rawLabel,80),note=textField(rawNote,500)||'';
  if(!FILM.test(id)||(filmIds&&!filmIds.has(id))||!label||typeof rawUrl!=='string'||rawUrl.length>2000)continue;
  let url;try{url=new URL(rawUrl);if(url.protocol!=='https:'||url.username||url.password)continue}catch{continue}
  const season=Number(rawSeason),option={label,url:url.href,note,playable:true,private:true,...(Number.isInteger(season)&&season>0&&season<=100?{season}:{})};
  const items=links[id]??=[];if(!items.some(x=>x.url===option.url))items.push(option);
 }return links;
}
export class DriveSyncClient{
  constructor(config={},dependencies={}){
    this.config=config;this.filmIds=config.filmIds?new Set(config.filmIds):null;
    this.fetch=dependencies.fetch||globalThis.fetch?.bind(globalThis);
    this.storage=dependencies.storage===undefined?globalThis.localStorage:dependencies.storage;
    try{this.sessionStorage=dependencies.sessionStorage===undefined?globalThis.sessionStorage:dependencies.sessionStorage}catch{this.sessionStorage=null}
    this.expiryTimer=null;
    this.now=dependencies.now||Date.now;
    this.uuid=dependencies.uuid||(()=>globalThis.crypto.randomUUID());
    this.getToken=dependencies.getToken||acquireToken;this.chooseSheet=dependencies.chooseSheet||pickSheet;
    this.connection=null;this.privateLinks=Object.create(null);this.privateIcons=Object.create(null);this.pending=null;this.busy=false;this.connecting=false;this.generation=0;this.last=null;
  }
  prepare(){return prepareGoogleDrive()}
  get configured(){return driveConfigured(this.config)}
  get connected(){return !!this.connection&&this.connection.expiresAt>this.now()+1000&&!!this.connection.fileId}
  forgetTabSession(){
    if(this.expiryTimer!==null){clearTimeout(this.expiryTimer);this.expiryTimer=null}
    try{this.sessionStorage?.removeItem(TAB_SESSION_KEY)}catch{}
  }
  readTabSession(){
    let c;
    try{c=JSON.parse(this.sessionStorage?.getItem(TAB_SESSION_KEY)||'null')}catch{this.forgetTabSession();return null}
    if(!c)return null;
    if(c.clientId!==this.config.clientId||typeof c.token!=='string'||!c.token||c.token.length>4096||/\s/.test(c.token)||!Number.isFinite(c.expiresAt)||c.expiresAt<=this.now()+1000||c.expiresAt>this.now()+3600*1000||typeof c.actor!=='string'||!ACTOR.test(c.actor)||typeof c.fileId!=='string'||!ID.test(c.fileId)){this.forgetTabSession();return null}
    return {token:c.token,expiresAt:c.expiresAt,actor:c.actor,fileId:c.fileId}
  }
  rememberTabSession(c){
    if(!this.sessionStorage)return;
    this.forgetTabSession();
    // Short-lived access token only; no refresh token, no journal, no localStorage.
    try{this.sessionStorage.setItem(TAB_SESSION_KEY,JSON.stringify({...c,clientId:this.config.clientId}))}catch{return}
    this.expiryTimer=setTimeout(()=>{if(this.connection?.expiresAt<=this.now()+1000){this.connection=null;this.privateLinks=Object.create(null);this.privateIcons=Object.create(null);this.onPrivateLinksCleared?.()}this.forgetTabSession()},Math.max(0,c.expiresAt-this.now()));this.expiryTimer?.unref?.()
  }
  async restore(){
    if(!this.configured||this.connecting||this.busy)return null;
    const c=this.readTabSession();if(!c)return null;
    this.connecting=true;const generation=++this.generation;
    try{
      // Revalidate both the actual Google identity and access to the same sheet; never append during restore.
      const identity=await this.api('https://openidconnect.googleapis.com/v1/userinfo',c.token);
      if('g_'+identity.sub!==c.actor)throw problem('IDENTITY','Не удалось подтвердить сохранённый аккаунт.');
      const state=this.replay(await this.read(c),c);
      if(!state.data.user)throw problem('PERMISSION','Этот аккаунт больше не входит в общую фильмотеку.');
      if(generation!==this.generation)throw problem('CANCELED','Подключение отменено.');
      if(c.expiresAt<=this.now()+1000)throw problem('AUTH_REQUIRED','Срок входа в Google истёк.');
      const {links:privateLinks,icons:privateIcons}=await this.readPrivateLinks(c);if(generation!==this.generation)throw problem('CANCELED','Подключение отменено.');
      this.connection=c;this.privateLinks=privateLinks;this.privateIcons=privateIcons;this.last=state;this.rememberTabSession(c);return state.data
    }catch(error){
      if(generation===this.generation){this.connection=null;this.last=null;this.forgetTabSession()}
      throw error
    }finally{this.connecting=false}
  }
  requireConnection(){
    if(!this.connection||this.connection.expiresAt<=this.now()+1000){this.forgetTabSession();throw problem('AUTH_REQUIRED','Нужно снова войти в Google.')};
    if(!this.connection.fileId)throw problem('NOT_FOUND','Выберите общую таблицу.');
    return this.connection;
  }
  async api(url,token,options={}){
    let r;try{r=await this.fetch(url,{...options,cache:'no-store',headers:{Accept:'application/json',...(options.body?{'Content-Type':'application/json'}:{}),Authorization:'Bearer '+token},credentials:'omit',referrerPolicy:'no-referrer'})}
    catch(cause){throw problem('NETWORK','Нет связи с Google. Проверьте подключение.',cause)}
    if(!r.ok){if(r.status===401)this.forgetTabSession();throw apiError(r.status)}
    try{return await r.json()}catch(cause){throw problem('RESPONSE','Некорректный ответ Google.',cause)}
  }
  url(fileId){return 'https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(fileId)+'/values/'+encodeURIComponent(SHEET_RANGE)}
  async read(c=this.requireConnection()){
    return (await this.api(this.url(c.fileId)+'?valueRenderOption=UNFORMATTED_VALUE',c.token)).values||[];
  }
  async readPrivateLinks(c){
    const base='https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(c.fileId)+'/values/';
    const read=async range=>{
      try{return (await this.api(base+encodeURIComponent(range)+'?valueRenderOption=UNFORMATTED_VALUE',c.token)).values||[]}
      catch(e){if(e.code==='AUTH_REQUIRED')throw e;return []}
    };
    const [rows,iconRows]=await Promise.all([read(PRIVATE_LINKS_RANGE),read(PRIVATE_ICONS_RANGE)]);
    return {links:parsePrivateLinks(rows,this.filmIds),icons:parsePrivateIcons(iconRows)};
  }
  feedbackRange(c,range='A:C'){return 'https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(c.fileId)+'/values/'+encodeURIComponent("'"+FEEDBACK_ATTACHMENT_TAB+"'!"+range)}
  async uploadFeedbackImage(file){
    const c=this.requireConnection(),generation=this.generation;
    if(!this.last?.data.user||!file||!attachmentName(file.name)||file.size>MAX_ATTACHMENT_BYTES||file.size<12)throw problem('INVALID_ACTION','Выберите PNG, JPG или WebP до 1 МБ.');
    const bytes=new Uint8Array(await file.arrayBuffer());if(bytes.length!==file.size)throw problem('INVALID_ACTION','Не удалось прочитать изображение.');
    const id=this.uuid(),rows=attachmentRows(id,bytes,file.type);
    if(c!==this.connection||generation!==this.generation)throw problem('CANCELED','Подключение изменилось.');
    let response;try{response=await this.api(this.feedbackRange(c)+':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS',c.token,{method:'POST',body:JSON.stringify({majorDimension:'ROWS',values:rows})})}
    catch(e){if(e.code==='NOT_FOUND'||e.code==='API')throw problem('ATTACHMENTS_UNAVAILABLE','Хранилище вложений недоступно. Текст сообщения можно отправить отдельно.',e);throw e}
    if(c!==this.connection||generation!==this.generation)throw problem('CANCELED','Подключение изменилось.');
    const ref={id,name:attachmentName(file.name),mime:file.type,size:file.size,start:appendedAttachmentStart(response,rows.length),count:rows.length};
    if(!cleanAttachments([ref]))throw problem('RESPONSE','Некорректный адрес сохранённого изображения.');
    return ref;
  }
  async readFeedbackImage(ref){
    const c=this.requireConnection(),generation=this.generation;
    const valid=cleanAttachments([ref]);
    const user=this.last?.data.user;
    const authorized=valid&&user&&this.last.data.state.wishes.some(w=>w.category==='feedback'&&(w.user===user.id||user.admin)&&feedbackAttachmentRefs(w).some(a=>JSON.stringify(a)===JSON.stringify(valid[0])));
    if(!authorized)throw problem('PERMISSION','Изображение недоступно.');
    const a=valid[0],range='A'+a.start+':C'+(a.start+a.count-1);
    const response=await this.api(this.feedbackRange(c,range)+'?valueRenderOption=UNFORMATTED_VALUE',c.token);
    if(c!==this.connection||generation!==this.generation)throw problem('CANCELED','Подключение изменилось.');
    return new Blob([decodeAttachment(response.values||[],a)],{type:a.mime});
  }
  async append(op,c=this.requireConnection()){
    return this.api(this.url(c.fileId)+':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS',c.token,{method:'POST',body:JSON.stringify({majorDimension:'ROWS',values:[encodeEvent(op)]})});
  }
  replay(rows,c=this.requireConnection()){return replayDriveRows(rows,c.actor,this.filmIds)}
  /**
   * Connect/reauthorize from a click handler; the optional short session lives in sessionStorage only.
   * If no remembered file exists, Google Picker must be used for per-file access.
   */
  async connect({name='',requestName,forcePicker=false,chooseAccount=false,rememberTab=true}={}){
    if(!this.configured)throw problem('NOT_CONFIGURED','Общий режим Google пока не настроен.');
    if(this.connecting||this.busy)throw problem('BUSY','Подождите завершения текущего действия.');
    this.connecting=true;const generation=++this.generation;this.connection=null;this.privateLinks=Object.create(null);this.privateIcons=Object.create(null);this.last=null;this.forgetTabSession();
    try{
      const remembered=readRemembered(this.storage);
      // First await invokes getToken immediately from the click handler.
      const granted=await this.getToken(this.config,remembered.lastSub,chooseAccount);
      const identity=await this.api('https://openidconnect.googleapis.com/v1/userinfo',granted.token);
      if(typeof identity.sub!=='string'||!ID.test(identity.sub))throw problem('IDENTITY','Не удалось подтвердить Google-аккаунт.');
      const actor='g_'+identity.sub;
      const expiresAt=this.now()+Math.min(3600,Math.max(1,granted.expiresIn))*1000;
      const c={token:granted.token,expiresAt,actor,fileId:null};
      let fileId=!forcePicker&&remembered.files?.[actor];
      if(typeof fileId!=='string'||!ID.test(fileId))fileId=null;
      let rows;
      if(fileId){
        c.fileId=fileId;
        try{rows=await this.read(c)}catch(e){if(!['PERMISSION','NOT_FOUND'].includes(e.code))throw e;fileId=null}
      }
      if(!fileId){fileId=await this.chooseSheet(this.config,c.token);if(typeof fileId!=='string'||!ID.test(fileId))throw problem('WRONG_SHEET','Не удалось определить выбранную таблицу.');c.fileId=fileId;rows=await this.read(c)}
      let state=this.replay(rows,c);
      if(!state.data.user){
        if(Object.keys(state.data.profiles).length>=2)throw problem('FULL','К этой фильмотеке уже подключены два участника.');
        if(generation!==this.generation)throw problem('CANCELED','Подключение отменено.');
        if(typeof requestName==='function'){
          name=await requestName();
          if(name==null||generation!==this.generation)throw problem('CANCELED','Подключение отменено.');
          if(c.expiresAt<=this.now()+1000)throw problem('AUTH_REQUIRED','Срок входа в Google истёк. Подключитесь снова.');
          // The participant may have joined on another device while the name dialog was open.
          rows=await this.read(c);state=this.replay(rows,c);
        }
        if(!state.data.user){
          if(Object.keys(state.data.profiles).length>=2)throw problem('FULL','К этой фильмотеке уже подключены два участника.');
          const displayName=textField(name,40);
          if(!displayName)throw problem('NAME_REQUIRED','Введите имя для общей фильмотеки.');
          if(generation!==this.generation)throw problem('CANCELED','Подключение отменено.');
          const op={id:this.uuid(),actor,time:new Date(this.now()).toISOString(),action:{type:'join',name:displayName}};
          // A lost response must not prevent a successfully appended join from being detected.
          try{await this.append(op,c)}catch(e){if(!uncertain(e))throw e}
          rows=await this.read(c);state=this.replay(rows,c);
          if(!state.data.user)throw problem('JOIN_FAILED','Не удалось добавить участника. Попробуйте подключиться ещё раз.');
        }
      }
      if(generation!==this.generation)throw problem('CANCELED','Подключение отменено.');
      if(this.pending&&this.pending.key!==actor+'|'+fileId)this.pending=null;
      const {links:privateLinks,icons:privateIcons}=await this.readPrivateLinks(c);if(generation!==this.generation)throw problem('CANCELED','Подключение отменено.');
      this.connection=c;this.privateLinks=privateLinks;this.privateIcons=privateIcons;this.last=state;
      remember(this.storage,{lastSub:identity.sub,files:{...(remembered.files||{}),[actor]:fileId}});
      if(rememberTab)this.rememberTabSession(c);
      return state.data;
    }finally{this.connecting=false}
  }
  async fetchSession(){
    const c=this.requireConnection(),generation=this.generation;
    const state=this.replay(await this.read(c),c);
    if(c!==this.connection||generation!==this.generation)throw problem('CANCELED','Подключение изменилось.');
    if(!state.data.user)throw problem('PERMISSION','Этот аккаунт больше не входит в общую фильмотеку.');
    const {links:privateLinks,icons:privateIcons}=await this.readPrivateLinks(c);if(c!==this.connection||generation!==this.generation)throw problem('CANCELED','Подключение изменилось.');
    this.privateLinks=privateLinks;this.privateIcons=privateIcons;this.last=state;return state.data;
  }
  async action(body){
    if(this.busy||this.connecting)throw problem('BUSY','Дождитесь сохранения предыдущего действия.');
    this.busy=true;
    try{
      const c=this.requireConnection(),generation=this.generation,key=c.actor+'|'+c.fileId;
      const action=cleanAction(body,this.filmIds);
      const before=this.replay(await this.read(c),c);
      if(c!==this.connection||generation!==this.generation)throw problem('CANCELED','Подключение изменилось.');
      const signature=JSON.stringify(action);
      if(this.pending?.key===key&&before.seen.has(this.pending.op.id)){
        const prior=this.pending;this.pending=null;
        if(prior.signature===signature){if(!before.applied.has(prior.op.id))throw problem('INVALID_ACTION','Предыдущее изменение не применено.');this.last=before;return before.data}
      }
      if(action?.type==='wish'&&before.data.user&&pendingActorWish(before.data.state.wishes,actorWishKey(action.text))){this.last=before;return before.data}
      if(!allowed(action,before.data))throw problem('INVALID_ACTION','Недопустимое действие или нет прав.');
      if(this.pending&&this.pending.key===key&&this.pending.signature!==signature)throw problem('PENDING','Предыдущее сохранение не подтверждено. Повторите прежнее действие.');
      const op=this.pending?.key===key&&this.pending.signature===signature?this.pending.op:{id:this.uuid(),actor:c.actor,time:new Date(this.now()).toISOString(),action};
      this.pending={key,signature,op};
      let appendFailure;
      try{await this.append(op,c)}catch(e){appendFailure=e;if(!uncertain(e)){this.pending=null;throw e}}
      let result;
      try{result=this.replay(await this.read(c),c)}catch(e){throw e}
      if(c!==this.connection||generation!==this.generation)throw problem('CANCELED','Подключение изменилось.');
      if(!result.seen.has(op.id))throw problem('PENDING','Сохранение не подтверждено. Повторите то же действие: дубликат не появится.',appendFailure);
      this.pending=null;
      if(!result.applied.has(op.id))throw problem('INVALID_ACTION','Изменение не применено: запись могла быть изменена другим участником.');
      this.last=result;return result.data;
    }finally{this.busy=false}
  }
  request(path,data){if(path==='action')return this.action(data);if(path==='logout')return Promise.resolve(this.disconnect());return Promise.reject(problem('INVALID_ACTION','Используйте вход через Google.'))}
  disconnect(){this.generation++;this.forgetTabSession();this.connection=null;this.privateLinks=Object.create(null);this.privateIcons=Object.create(null);this.last=null;this.pending=null;return {mode:'shared',user:null}}
}
export const drivePollDelay=(view,hidden=false)=>hidden?null:view==='detail'?5000:30000;
/** Polling has no overlapping requests, no traffic from hidden pages, and
 * schedules a refresh immediately on return to a visible page. */
export function createDrivePoller({refresh,getView,documentRef=globalThis.document,timers=globalThis,onError=()=>{}}){
  let timer=null,active=false,running=false,immediate=false;
  const hidden=()=>documentRef?.hidden===true;
  const clear=()=>{if(timer!==null)timers.clearTimeout(timer);timer=null};
  function schedule(now=false){
    clear();if(!active||hidden())return;
    if(running){immediate=immediate||now;return}
    timer=timers.setTimeout(run,now?0:drivePollDelay(getView(),hidden()));
  }
  async function run(){
    timer=null;if(!active||hidden()||running)return;running=true;
    try{await refresh()}catch(e){try{onError(e)}catch{}}
    finally{running=false;const now=immediate;immediate=false;schedule(now)}
  }
  const visibility=()=>{clear();if(!hidden())schedule(true)};
  return {
    start(){if(active)return;active=true;documentRef?.addEventListener('visibilitychange',visibility);schedule()},
    stop(){active=false;immediate=false;clear();documentRef?.removeEventListener('visibilitychange',visibility)},
    reschedule({refreshNow=false}={}){schedule(refreshNow)}
  };
}
