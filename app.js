import {PresenceClient,HEARTBEAT_MS} from './presence.js?v=0.5.51';
import {mediaSourceKey,createMediaSourceMemory} from './media-source-memory.js?v=0.5.49';
import {seriesParts,seriesPartsLabel,partEpisodeLabel} from './series-parts.js?v=0.5.31';
import {catalog,catalogByNewestAddition} from './catalog.js?v=0.5.47';
import {trailerOptions,externalTrailerOptions,trailerUrl,trailerEmbed} from './trailers.js?v=0.5.43';
import {confirmedWatchLinks as priorWatchLinks} from './watch-links-expanded.js?v=0.5.38';
import {newWatchLinks as updatedOfficialLinks} from './catalog-added.js?v=0.5.28';
const addedIds=new Set(['52863','2826']);
const confirmedWatchLinks=id=>{const prior=priorWatchLinks(id);const publicLinks=prior.length||!addedIds.has(id)?prior:(updatedOfficialLinks[id]||[]).filter(x=>x.playable===true);const privateLinks=driveMode&&!driveNeedsAuth&&me&&drive.connected?drive.privateLinks[id]||[]:[];return [...publicLinks,...privateLinks.filter(x=>!publicLinks.some(p=>p.url===x.url))]};
import {profiles,labels,readState,saveState,setStatus,getStatus,getRating,setRating,isRating,averageRating,ratingLabel,formatAverageRating,addComment,addWish,removeOwn,filterCatalog,featuredCatalog,shuffleCatalog,pendingText,wishCategoryOf, safeUrl,key,formatCommentTime,avatarCropRect,moveAvatarCrop,unreadNotifications,activeWishQuestion} from './model.js?v=0.5.45';

import {fetchSession as serverSession,request as serverRequest} from './shared.js';
import {DriveSyncClient,createDrivePoller,validAvatar,validPrivateIcon} from './drive-sync.js?v=0.5.59';
import {MAX_ATTACHMENT_BYTES,MAX_ATTACHMENTS,attachmentName,imageSignature,feedbackAttachmentRefs} from './feedback.js?v=0.5.27';
import {DESCRIPTION_SIZE_KEY,readDescriptionSize,saveDescriptionSize} from './preferences.js?v=0.5.19';
import {actorCastByFilm} from './actor-data.js?v=0.5.39';
import {actors,actorCatalogMembers,actorById,actorSummary,isActorId,loadActor,parseActorRoute,actorRoute} from './actor-registry.js?v=0.5.59';
import {actorCreditDetails} from './actor-credit-details.js?v=0.5.48';
import {actorCreditCasts} from './actor-credit-casts.js?v=0.5.50';
import {actorRoleLabels,actorCreditInCatalog,sortActorCredits,actorWishText,pendingActorWish} from './actor-filmography.js?v=0.5.59';
import {GUEST_FAVORITES_KEY,readGuestFavorites,writeGuestFavorites,setFavoriteId,normalizeFavoriteIds,favoriteActorsForCredit,favoriteActorsForFilm,favoriteActorForCastName,isAnthologyCredit,exactFilmKey,exactCreditKey} from './actor-favorites.js?v=0.5.59';
import {releasesThrough,formatReleaseAttribution} from './release-history.js?v=0.5.59';
// Separate Watch Together OAuth project. Do not copy QuietDay configuration.
// Public OAuth client ID, website/API-restricted Picker key and separate project number.
const drive=new DriveSyncClient({clientId:"96837150940-efq1sgmas57brb1fdft4lbhnobone88q.apps.googleusercontent.com",apiKey:"AIzaSyAikxTXRLpNAC7-Z5Ni0ujOyTEzk41Y72k",appId:"96837150940",filmIds:catalog.map(f=>f.id)});
const demoProfiles=structuredClone(profiles);
let driveMode=false,driveReady=false,driveLoading=false,driveNeedsAuth=false;
drive.onPrivateLinksCleared=()=>{if(driveMode){driveNeedsAuth=true;clearFeedbackDrafts();updateHeader();if(route().view==='wishlist'&&wishCategory==='feedback')renderWishlist();refreshActorFavorites()}refreshViewingLinks()};
const fetchSession=()=>driveMode?drive.fetchSession():serverSession();
const request=(path,body)=>driveMode?drive.request(path,body):serverRequest(path,body);
const drivePoller=createDrivePoller({refresh:()=>refreshShared(),getView:()=>route().view});

let shared=false, me=null, busy=false, revision=0;
const $=(s,el=document)=>el.querySelector(s);
const main=$('#main'), modal=$('#modal'),lightbox=$('#lightbox'),trailerDialog=$('#trailer-dialog');
let state=readState(localStorage), filters={query:'',status:'all',genre:'all',sort:'default'}, wishFilter='pending', wishCategory='film', toastTimer, lastFocus;
const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
const imageUrl=url=>typeof url==='string'&&/^\.\/assets\/\d+-(poster(?:-large)?|backdrop(?:-large|-uhd)?|still-\d+(?:-full|-large|-uhd)?)\.webp$/.test(url)?url:safeUrl(url);
const localImageUrl=url=>typeof url==='string'&&url.startsWith('./assets/')?imageUrl(url):null;
const stillThumbnail=im=>localImageUrl(im.url)||localImageUrl(im.full)||im.url;
const img=(url,alt,attrs='')=>imageUrl(url)?`<img src="${esc(imageUrl(url))}" alt="${esc(alt)}" ${attrs} draggable="false" referrerpolicy="no-referrer">`:'';
// Only entries with an explicitly verified alternate poster receive a retry.
function posterImg(f,alt,attrs=''){
 const fallback=imageUrl(f.posterFallback);
 return img(f.poster,alt,attrs+(fallback?' data-poster-fallback="'+esc(fallback)+'"':''));
}
const highDprMedia='(min-width:2200px), (min-width:1200px) and (min-resolution:1.5dppx)';
// Alternate media are opt-in, verified, whole-image records. Never infer CDN paths.
const mediaAttempts=new WeakMap();
const rememberedMedia=createMediaSourceMemory((()=>{try{return localStorage}catch{return null}})());
function mediaAlternatives(records,kind){
 return (Array.isArray(records)?records:[]).filter(r=>r&&typeof r==='object').map(r=>{
  const url=imageUrl(kind==='gallery'?(r.full||r.url):(r.url||r.full));
  return {url,large:kind==='thumbnail'?null:imageUrl(r.large),uhd:kind==='thumbnail'?null:imageUrl(r.uhd),
   caption:typeof r.caption==='string'?r.caption:'',sourceLabel:typeof r.sourceLabel==='string'?r.sourceLabel:'',sourceUrl:safeUrl(r.sourceUrl)};
 }).filter(r=>r.url&&r.sourceLabel&&(kind==='backdrop'||r.caption));
}
function mediaAttrs(records,kind){
 const alternatives=mediaAlternatives(records,kind);
 return alternatives.length?' data-media-kind="'+kind+'" data-media-alternatives="'+esc(JSON.stringify(alternatives))+'"':'';
}
function backdropImg(f,attrs=''){
 const u=imageUrl(f.backdropUhd||''),l=imageUrl(f.backdropLarge||''),extra=mediaAttrs(f.backdropFallbacks,'backdrop');
 // Retain original picture markup for cards without explicitly configured alternatives.
 if(!extra)return u||l?`<picture>${u?`<source media="${highDprMedia}" srcset="${esc(u)}">`:''}${l?`<source media="(min-width:1200px)" srcset="${esc(l)}">`:''}${img(f.backdrop,'',attrs)}</picture>`:img(f.backdrop,'',attrs);
 return `<picture><source media="${highDprMedia}" ${u?'srcset="'+esc(u)+'"':''}><source media="(min-width:1200px)" ${l?'srcset="'+esc(l)+'"':''}>${img(f.backdrop,'',attrs+extra)}</picture><span class="media-backdrop-source" data-media-backdrop-source hidden></span>`;
}
function thumbnailImg(im){
 const primary={url:imageUrl(stillThumbnail(im)),caption:im.caption,sourceLabel:im.sourceLabel||''};
 const alternatives=mediaAlternatives(im.fallbacks,'thumbnail'),key=mediaSourceKey('thumbnail',primary,alternatives);
 if(!key)return img(primary.url,im.caption,'loading="lazy" decoding="async"');
 const index=rememberedMedia.get(key,alternatives.length),initial=index>=0?alternatives[index]:primary;
 return img(initial.url,initial.caption,'loading="lazy" decoding="async"'+mediaAttrs(im.fallbacks,'thumbnail')+
  ' data-media-primary="'+esc(JSON.stringify(primary))+'" data-media-memory-key="'+esc(key)+'"'+
  (index>=0?' data-media-initial-index="'+index+'" data-active-fallback="'+index+'"':''));
}
function mediaState(image){
 let state=mediaAttempts.get(image);
 if(!state){
  let alternatives=[];
  try{alternatives=JSON.parse(image.dataset.mediaAlternatives||'[]')}catch{}
  let primary=null;try{primary=JSON.parse(image.dataset.mediaPrimary||'null')}catch{}
  const initial=Number(image.dataset.mediaInitialIndex??-1),active=initial>=0?alternatives[initial]:null;
  state={alternatives,next:0,attempted:new Set(),active:active||null,index:active?initial:-1,
   primary,key:image.dataset.mediaMemoryKey||'',startedRemembered:!!active};
  if(active){const initialUrl=absoluteImage(image.getAttribute('src'));if(initialUrl)state.attempted.add(initialUrl)}
  mediaAttempts.set(image,state);
 }
 return state;
}
function absoluteImage(url){try{return new URL(url,document.baseURI).href}catch{return ''}}
function clearMediaSources(image){if(image.parentElement?.tagName==='PICTURE')image.parentElement.querySelectorAll('source').forEach(e=>e.removeAttribute('srcset'))}
function appendMediaSource(node,record,prefix){
 node.replaceChildren(document.createTextNode(prefix));
 if(record.sourceUrl){const a=document.createElement('a');a.href=record.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';a.textContent=record.sourceLabel+' ↗';node.append(a)}
 else node.append(document.createTextNode(record.sourceLabel));
}
function updateThumbnailSources(){
 const target=$('[data-media-stills-sources]');if(!target)return;
 target.replaceChildren();
 const selected=new Map();
 let all=true;
 for(const image of document.querySelectorAll('.shot img')){
  const record=mediaAttempts.get(image)?.active;
  if(!record||mediaAttempts.get(image)?.index<0||image.classList.contains('image-error')){all=false;continue}
  selected.set(record.sourceLabel+'\n'+record.sourceUrl,record);
 }
 const primary=$('[data-media-primary-source]');
 if(primary)primary.hidden=all&&selected.size>0;
 for(const record of selected.values()){const span=document.createElement('span');span.className='source-link';appendMediaSource(span,record,'Кадры: ');target.append(span)}
 target.hidden=!selected.size;
}
function setMediaCaption(image,record,index){
 if(image.dataset.mediaKind==='thumbnail'){
  image.alt=record.caption;image.closest('.shot')?.setAttribute('aria-label',record.caption+' · '+record.sourceLabel);
  image.dataset.activeFallback=String(index);updateThumbnailSources();
 }else if(image.dataset.mediaKind==='backdrop'){
  const el=image.parentElement?.nextElementSibling;if(el?.matches('[data-media-backdrop-source]')){appendMediaSource(el,record,'Фон: ');el.hidden=false}
 }else if(image.id==='large-image'){
  image.alt=record.caption;appendMediaSource($('#image-caption'),record,record.caption+' · ');
  const thumb=galleryFilm?.id===route().id?document.querySelector('.shot[data-shot="'+galleryIndex+'"] img'):null;
  if(thumb?.dataset.mediaKind==='thumbnail'&&Number(thumb.dataset.activeFallback??-1)!==index){
   const thumbState=mediaState(thumb),alternate=thumbState.alternatives[index];
   if(alternate){thumbState.next=Math.max(thumbState.next,index+1);thumb.classList.remove('image-error');if(!applyMediaRecord(thumb,thumbState,alternate,index))mediaFailed(thumb)}
  }
 }
}
function applyMediaRecord(image,state,record,index){
 // Choose one explicitly supplied responsive URL at the current viewport. This avoids
 // transient duplicate fetches from stale picture source elements when sources change.
 clearMediaSources(image);
 const preferred=matchMedia(highDprMedia).matches?[record.uhd,record.large,record.url]:matchMedia('(min-width:1200px)').matches?[record.large,record.url]:[record.url];
 const url=preferred.find(u=>u&&!state.attempted.has(absoluteImage(u)));
 if(!url)return false;
 const previousIndex=state.index;
 state.active=record;state.index=index;
 if(index>=0)setMediaCaption(image,record,index);
 else if(previousIndex>=0)restorePrimaryMediaCaption(image,record);
 state.attempted.add(absoluteImage(url));image.src=url;return true;
}
function restorePrimaryMediaCaption(image,record){
 if(image.dataset.mediaKind==='thumbnail'){
  image.alt=record.caption;delete image.dataset.activeFallback;delete image.dataset.mediaInitialIndex;
  image.closest('.shot')?.setAttribute('aria-label',record.caption);updateThumbnailSources();
 }else if(image.id==='large-image'){
  image.alt=record.caption;
  if(record.sourceUrl)appendMediaSource($('#image-caption'),record,record.caption+' · ');
  else $('#image-caption').textContent=record.caption+' · '+(record.sourceLabel||'TVmaze');
  const thumb=galleryFilm?.id===route().id?document.querySelector('.shot[data-shot="'+galleryIndex+'"] img'):null;
  if(thumb?.dataset.activeFallback!==undefined){
   const st=mediaState(thumb);rememberedMedia.forget(st.key);delete thumb.dataset.mediaInitialIndex;
   if(st.primary){st.attempted.delete(absoluteImage(st.primary.url));thumb.classList.remove('image-error');applyMediaRecord(thumb,st,st.primary,-1)}
  }
 }
}
function selectedMediaUrl(image){
 if(image.currentSrc)return image.currentSrc;
 // During a stalled initial request Chromium may leave currentSrc empty; the
 // explicitly authored single-URL source that matches the viewport is selected.
 if(image.parentElement?.tagName==='PICTURE')for(const el of image.parentElement.querySelectorAll('source[srcset]')){
  if(!el.media||matchMedia(el.media).matches)return el.getAttribute('srcset');
 }
 return image.getAttribute('src')||'';
}
function attemptMediaFallback(image){
 const state=mediaState(image);
 const failed=absoluteImage(selectedMediaUrl(image));
 if(failed)state.attempted.add(failed);
 // If the original responsive variant failed, try the explicit base resolution once.
 const hasSources=image.parentElement?.tagName==='PICTURE'&&image.parentElement.querySelector('source[srcset]');
 const base=absoluteImage(image.getAttribute('src'));
 if(hasSources){clearMediaSources(image);if(base&&!state.attempted.has(base)){state.attempted.add(base);return true}}
 if(state.index>=0)rememberedMedia.forget(state.key,state.index);
 if(state.active&&applyMediaRecord(image,state,state.active,state.index))return true;
 // A stored alternate which no longer works must not lock out the original.
 if(state.startedRemembered&&state.primary){
  state.startedRemembered=false;
  if(applyMediaRecord(image,state,state.primary,-1))return true;
 }
 while(state.next<state.alternatives.length){const i=state.next++;if(applyMediaRecord(image,state,state.alternatives[i],i))return true}
 return false;
}
function mediaFailed(image){
 image.classList.add('image-error');
 if(image.dataset.mediaKind==='thumbnail'){delete image.dataset.activeFallback;updateThumbnailSources()}
 if(image.dataset.mediaKind==='backdrop'){const el=image.parentElement?.nextElementSibling;if(el?.matches('[data-media-backdrop-source]'))el.hidden=true}
 if(image.id==='large-image'&&image.dataset.mediaKind==='gallery')$('#image-caption').textContent=image.alt+' · Кадр недоступен';
}
const formatDate=t=>{try{return new Date(t).toLocaleDateString('ru-RU',{day:'numeric',month:'short'})}catch{return ''}};
const avatarContent=p=>p?.avatar&&validAvatar(p.avatar)?`<img src="${esc(p.avatar)}" alt="">`:esc(p?.letter||'•');
const avatar=p=>`<span class="avatar ${p==='friend'?'friend':''}" aria-label="${esc(profiles[p].name)}">${avatarContent(profiles[p])}</span>`;
const statusOptions=selected=>Object.entries(labels).map(([v,l])=>`<option value="${v}" ${v===selected?'selected':''}>${l}</option>`).join('');
const external=(url,label,cls='source-link')=>safeUrl(url)?`<a href="${esc(safeUrl(url))}" class="${cls}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`:'';
const filmById=id=>catalog.find(f=>f.id===id);
function toast(message){const t=$('#toast');t.textContent=message;t.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('visible'),2800)}
function persist(){if(shared)return; if(!saveState(localStorage,state))toast('Не удалось сохранить в браузере. Изменения пока только в этой вкладке.');updateHeader()}
let notificationTarget=null;
function closeNotifications(){const popup=$('#notification-popup');popup.hidden=true;$('#notification-bell').setAttribute('aria-expanded','false')}
function completedWishTitle(id){
 const result=state.wishes.find(w=>w.id===id)?.result;
 return [...(result?.added||[]),...(result?.existing||[])].map(filmById).filter(Boolean).map(f=>f.title).join(', ').slice(0,120)||'Готовое пожелание';
}
function updateNotifications(){
 const wrap=$('#notification-wrap'),badge=$('#notification-count'),bell=$('#notification-bell');
 wrap.hidden=!shared||!me;if(wrap.hidden){closeNotifications();return}
 const items=unreadNotifications(state).filter(n=>n.kind==='wish'||n.kind==='wish-done'||n.kind==='feedback'||filmById(n.film));
 badge.textContent=items.length;badge.hidden=!items.length;
 bell.setAttribute('aria-label','Уведомления'+(items.length?': '+items.length:''));
 $('#notification-list').innerHTML=items.length?items.map(n=>`<button type="button" class="notification-item ${n.kind}" data-notification-kind="${n.kind}" data-notification-id="${esc(n.id)}"><span class="notification-dot" aria-hidden="true"></span><span><strong>${n.kind==='wish'?'Пупсик · Нужно уточнение':n.kind==='wish-done'?'Пупсик · Пожелание выполнено':n.kind==='feedback'?'Пупсик · Ответ на обращение':esc(profiles[n.user]?.name||'Участник')+' · Новый комментарий'}</strong><span>${esc(n.kind==='wish'?(n.candidate||(state.wishes.find(w=>w.id===n.id)?.category==='feedback'?'Обратная связь ждёт ответа':'Пожелание ждёт ответа')):n.kind==='wish-done'?completedWishTitle(n.ticket):n.kind==='feedback'?(state.wishes.find(w=>w.id===n.ticket)?.subject||'Обратная связь'):filmById(n.film)?.title)}</span><small>${esc(formatCommentTime(n.time))}</small></span></button>`).join(''):'<p class="hint">Новых уведомлений нет.</p>';
}
function finishNotificationNavigation(){
 const target=notificationTarget;notificationTarget=null;
 if(!target||target.actor!==me?.id)return;
 const attr=target.kind==='wish'||target.kind==='wish-done'||target.kind==='feedback'?'wishId':'commentId';
 const selector=target.kind==='wish'||target.kind==='wish-done'||target.kind==='feedback'?'.wish-item':'.comment';
 const el=Array.from(document.querySelectorAll(selector)).find(e=>e.dataset[attr]===(target.ticket||target.id));
 if(!el)return;
 el.scrollIntoView({block:'center'});
 if(target.kind==='wish'){
  const form=el.querySelector('.wish-reply-form');
  if(form?.dataset.questionId===target.question)form.querySelector('textarea')?.focus({preventScroll:true});
 }else if(target.kind==='wish-done'){
  const result=el.querySelector('[data-current-wish-result]');
  if(!result)return;result.scrollIntoView({block:'center'});result.focus({preventScroll:true});
  remoteAction({type:'notification-read',id:target.id},()=>{for(const b of main.querySelectorAll('[data-wish-done-read]'))if(b.dataset.wishDoneRead===target.id)b.remove()});
 }else if(target.kind==='feedback'){
  const message=Array.from(el.querySelectorAll('[data-feedback-message]')).find(e=>e.dataset.feedbackMessage===target.id);
  if(!message)return;message.scrollIntoView({block:'center'});message.focus({preventScroll:true});
  markFeedbackRead(target.id);
 }else{
  el.focus({preventScroll:true});
  remoteAction({type:'notification-read',id:target.id});
 }
}
function markFeedbackRead(id){remoteAction({type:'notification-read',id},()=>{for(const b of main.querySelectorAll('[data-feedback-read]'))if(b.dataset.feedbackRead===id)b.remove()})}
function openNotification(kind,id){
 const n=unreadNotifications(state).find(item=>item.kind===kind&&item.id===id);if(!n||busy)return;
 closeNotifications();notificationTarget={...n,actor:me.id};
 if(kind==='wish'){wishFilter='pending';wishCategory=wishCategoryOf(state.wishes.find(w=>w.id===id));}
 if(kind==='wish-done'){wishCategory='film';wishFilter='done'}
 if(kind==='feedback'){wishCategory='feedback';wishFilter=state.wishes.find(w=>w.id===n.ticket)?.state||'pending'}
 const hash=kind==='wish'||kind==='wish-done'||kind==='feedback'?'wishlist':'film/'+n.film;
 if(location.hash==='#'+hash){render();finishNotificationNavigation()}else navigate(hash);
}
const profileToggle=()=>$('#mobile-profile-toggle');
function closeMobileProfile(restoreFocus=false){
 $('#mobile-profile-popup').hidden=true;
 profileToggle().setAttribute('aria-expanded','false');
 if(restoreFocus)profileToggle().focus()
}
let descriptionSize=readDescriptionSize(localStorage);
function applyDescriptionSize(){
 document.documentElement.style.setProperty('--description-size',descriptionSize+'px');
 for(const b of document.querySelectorAll('[data-description-size]'))b.setAttribute('aria-pressed',String(Number(b.dataset.descriptionSize)===descriptionSize))
}
applyDescriptionSize();

function updateMobileProfile(){
 const member=shared&&!!me,connected=member&&driveMode&&!driveNeedsAuth&&drive.connected;
 const content=member?avatarContent(profiles[state.profile]):'Г';
 $('#mobile-profile-avatar').innerHTML=content;$('#mobile-menu-avatar').innerHTML=content;
 $('#mobile-menu-name').textContent=member?me.name:'Гость';$('#desktop-profile-name').textContent=member?me.name:'Гость';
 profileToggle().setAttribute('aria-label',(member?me.name:'Гость')+' · Меню профиля');
 $('#mobile-menu-sub').textContent=member?'Личный профиль':'Общая фильмотека';
 $('#mobile-drive-dot').hidden=!connected;
 $('#mobile-drive-button').hidden=shared&&!driveMode;
 $('#mobile-menu-status').classList.toggle('connected',connected);
 $('#mobile-drive-label').textContent=connected?'Подключён':driveNeedsAuth?'Войти снова':'Подключить';
 $('#mobile-drive-label').classList.toggle('connected',connected);
 $('#mobile-edit-profile').hidden=!member;$('#mobile-logout').hidden=!member;
}
// Release history is an authenticated Drive-participant feature, not a guest
// setting. Private labels are only ever inserted into the open dialog as text.
const releaseDialog=$('#release-history-dialog'),releaseButton=$('#release-history-button'),releaseBody=$('#release-log-body');
let releaseSession=null,releaseContentKey=null,releaseExpiryTimer=null;
function canViewReleaseHistory(){
 return !!(shared&&driveMode&&!driveNeedsAuth&&!drive.connecting&&drive.connected&&me&&state.profile===me.id&&drive.connection?.actor===me.id&&Object.hasOwn(profiles,me.id));
}
function clearReleaseHistory(){
 if(releaseExpiryTimer!==null){clearTimeout(releaseExpiryTimer);releaseExpiryTimer=null}
 releaseSession=null;releaseContentKey=null;releaseBody.replaceChildren();
 if(state&&Object.hasOwn(state,'releaseAttributions'))delete state.releaseAttributions;
 releaseButton.hidden=true;releaseButton.setAttribute('aria-expanded','false');
 if(releaseDialog.open)releaseDialog.close();
}
function renderReleaseHistory(){
 if(!canViewReleaseHistory()){clearReleaseHistory();return false}
 const current=/\b(\d+\.\d+\.\d+)\b/.exec($('#footer-version').textContent)?.[1];
 const releases=releasesThrough(current);
 const attribution=state.releaseAttributions||{};
 const key=JSON.stringify([current,attribution]);
 if(key===releaseContentKey)return true;
 const previousScroll=releaseBody.scrollTop;
 const fragment=document.createDocumentFragment();
 const element=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
 const dateFormat=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',timeZone:'UTC'});
 releases.forEach((entry,index)=>{
  const row=element('article','release-entry');
  const date=element('div','release-entry-date');const dateValue=new Date(entry.date+'T12:00:00Z');
  date.append(element('strong','',dateFormat.format(dateValue)),element('span','',entry.date.slice(0,4)));
  const content=element('div','release-entry-content'),meta=element('div','release-entry-meta');
  meta.append(element('span','release-version','v'+entry.version));
  if(index===0)meta.append(element('span','release-latest','Последняя версия'));
  const list=element('ul','');for(const change of entry.changes)list.append(element('li','',change));
  content.append(meta,element('h3','',entry.title),list);
  const label=formatReleaseAttribution(Object.hasOwn(attribution,entry.version)?attribution[entry.version]:null);
  if(label)content.append(element('p','release-attribution',label));
  row.append(date,content);fragment.append(row);
 });
 releaseBody.replaceChildren(fragment);releaseBody.scrollTop=previousScroll;releaseContentKey=key;return true;
}
function refreshReleaseHistory(){
 if(!canViewReleaseHistory()){clearReleaseHistory();return}
 const current=me.id+'|'+drive.connection.fileId;
 if(releaseSession!==current){
  if(releaseDialog.open)releaseDialog.close();
  releaseBody.replaceChildren();releaseContentKey=null;releaseSession=current;releaseButton.setAttribute('aria-expanded','false');
 }
 releaseButton.hidden=false;
 if(releaseDialog.open)renderReleaseHistory();
 // An open history must not survive expiry even when the tab-session option
 // was disabled or the browser is temporarily offline.
 if(releaseExpiryTimer!==null)clearTimeout(releaseExpiryTimer);
 releaseExpiryTimer=setTimeout(refreshReleaseHistory,Math.max(0,drive.connection.expiresAt-Date.now()-1000));
}
releaseButton.addEventListener('click',()=>{
 if(!canViewReleaseHistory()){clearReleaseHistory();return}
 closeMobileProfile();closeNotifications();
 if(!renderReleaseHistory())return;
 releaseBody.scrollTop=0;releaseDialog.showModal();releaseButton.setAttribute('aria-expanded','true');
 releaseDialog.querySelector('[data-release-close]').focus();
});
releaseDialog.querySelectorAll('[data-release-close]').forEach(button=>button.addEventListener('click',()=>releaseDialog.close()));
releaseDialog.addEventListener('click',event=>{
 if(event.target!==releaseDialog)return;
 const rect=releaseDialog.getBoundingClientRect();
 if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)releaseDialog.close();
});
releaseDialog.addEventListener('close',()=>{
 if(releaseDialog.open)return;
 releaseBody.replaceChildren();releaseContentKey=null;releaseButton.setAttribute('aria-expanded','false');
 if(canViewReleaseHistory()&&!releaseButton.hidden)releaseButton.focus();
});
const presence=new PresenceClient(drive);
let presenceSession=null,presenceState=null,presenceTimer=null,presenceExpiryTimer=null,presenceAuthTimer=null,presenceGeneration=0,presenceBusy=false,presenceRunning=false;
function presenceEligible(){return canViewReleaseHistory()&&Object.keys(profiles).length===2}
function paintPresence(){
 const eligible=presenceEligible(),button=$('#partner-presence'),setting=$('#presence-setting'),control=$('#presence-consent'),detail=$('#presence-setting-detail');
 setting.hidden=!eligible;
 if(presenceExpiryTimer!==null){clearTimeout(presenceExpiryTimer);presenceExpiryTimer=null}
 const other=presenceState?.other||'unknown',expiry=presenceState?.otherExpiry||0,status=other==='online'&&expiry<=Date.now()?'offline':other,own=presenceState?.own===true;
 button.hidden=!eligible||!own;
 if(button.hidden){$('#partner-avatar').replaceChildren();$('#partner-tooltip').textContent='';button.removeAttribute('aria-label');button.removeAttribute('data-status')}
 else{
  const partner=Object.keys(profiles).find(id=>id!==me.id),p=profiles[partner],label=p.name+' · '+({online:'В сети',offline:'Не в сети',unknown:'Статус недоступен'}[status]);
  $('#partner-avatar').innerHTML=avatarContent(p);$('#partner-tooltip').textContent=label;button.setAttribute('aria-label',label);button.dataset.status=status;
  if(status==='online'&&expiry>Date.now())presenceExpiryTimer=setTimeout(paintPresence,Math.max(1,expiry-Date.now()+1));
 }
 detail.textContent=own?'Включён. Друг видит статус только после своего согласия.':presenceState?'Выключен. Ваш статус не передаётся.':'Не удалось проверить статус. Попробуйте снова.';
 control.disabled=presenceBusy||presenceRunning;control.textContent=presenceBusy?'Сохраняем…':own?'Выключить':presenceState?'Включить':'Проверить';
}
function stopPresence(){
 if(presenceAuthTimer!==null){clearTimeout(presenceAuthTimer);presenceAuthTimer=null}
 if(presenceTimer!==null){clearTimeout(presenceTimer);presenceTimer=null}
 presenceGeneration++;presenceSession=null;presenceState=null;presenceBusy=false;presenceRunning=false;paintPresence()
}
function schedulePresence(){
 if(presenceTimer!==null)clearTimeout(presenceTimer);presenceTimer=null;
 if(presenceSession&&presenceEligible()&&!document.hidden)presenceTimer=setTimeout(()=>void refreshPresence(),HEARTBEAT_MS)
}
async function refreshPresence(){
 if(!presenceEligible()){stopPresence();return}
 if(document.hidden||presenceRunning||presenceBusy)return;
 const generation=presenceGeneration;
 presenceRunning=true;paintPresence();
 try{const value=await presence.heartbeat(()=>generation===presenceGeneration&&presenceEligible()&&!document.hidden&&!presenceBusy);if(generation===presenceGeneration)presenceState=value}
 catch{if(generation===presenceGeneration)presenceState=presenceState?.own?{own:true,other:'unknown'}:null}
 finally{if(generation===presenceGeneration){presenceRunning=false;paintPresence();schedulePresence()}}
}
function syncPresenceContext(){
 if(!presenceEligible()){if(presenceSession)stopPresence();else paintPresence();return}
 const c=drive.connection;
 if(presenceSession!==c){stopPresence();presenceSession=c;presenceAuthTimer=setTimeout(()=>{if(!presenceEligible())stopPresence()},Math.max(1,c.expiresAt-Date.now()+1));void refreshPresence()}
 else paintPresence();
}
async function togglePresence(){
 if(!presenceEligible()||presenceBusy||presenceRunning)return;
 if(!presenceState){void refreshPresence();return}
 const enable=!presenceState.own;
 if(enable&&!window.confirm('Показывать другому участнику, что фильмотека открыта в активной вкладке? В приватной таблице Google будет обновляться только текущее состояние. История посещений в приложении не ведётся; обычная история изменений Google может сохраняться. Вы можете отключить статус в любой момент.'))return;
 const generation=presenceGeneration;
 presenceBusy=true;paintPresence();
 try{const value=await presence.consent(enable,!document.hidden);if(generation===presenceGeneration)presenceState=value}
 catch{if(generation===presenceGeneration){presenceState=presenceState?.own?{own:true,other:'unknown'}:null;toast('Не удалось изменить статус. Проверьте подключение и повторите.');}}
 finally{if(generation===presenceGeneration){presenceBusy=false;paintPresence();schedulePresence()}}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(presenceTimer!==null)clearTimeout(presenceTimer);presenceTimer=null}else if(presenceSession)void refreshPresence()});
window.addEventListener('pagehide',()=>{if(presenceTimer!==null)clearTimeout(presenceTimer);presenceTimer=null});
window.addEventListener('pageshow',()=>{if(presenceSession&&!document.hidden)void refreshPresence()});
window.addEventListener('storage',e=>{if(presenceSession&&!document.hidden&&e.key?.startsWith('wt-presence-rate-v1:')&&e.newValue===null)void refreshPresence()});
function updateHeader(){
  updateMobileProfile();
  syncPresenceContext();
  updateNotifications();
  refreshReleaseHistory();
  $('#wish-count').textContent=state.wishes.filter(w=>w.state==='pending').length;
}
function route(){const hash=location.hash.slice(1);return hash.startsWith('film/')?{view:'detail',id:hash.slice(5)}:hash.startsWith('actor/')?(parseActorRoute(hash)||{view:'catalog'}):hash==='wishlist'?{view:'wishlist'}:{view:'catalog'}}
let savedCatalogView=null;
function captureCatalogView(){if(route().view!=='catalog')return; savedCatalogView={scrollY:window.scrollY,count:gridRendered,filters:JSON.stringify(filters)}}
function navigate(hash){if(hash.startsWith('film/'))captureCatalogView();else if(hash==='catalog'&&route().view!=='detail')savedCatalogView=null;if(location.hash==='#'+hash){render();window.scrollTo(0,0)}else location.hash=hash}
function render(){
  stopCarousel();stopGridObserver();stopActorPosterObserver();
  if(driveMode)drivePoller.reschedule();
  if(shared&&!me){renderLogin();return}
  const r=route();updateHeader();
  document.querySelectorAll('.nav-link').forEach(n=>{const active=n.dataset.view===(['detail','actor'].includes(r.view)?'catalog':r.view);n.classList.toggle('active',active);if(active)n.setAttribute('aria-current','page');else n.removeAttribute('aria-current')});
  if(r.view==='detail'&&filmById(r.id))renderDetail(filmById(r.id));
  else if(r.view==='actor'&&isActorId(r.id)){
   const a=actorById(r.id);
   if(a)renderActor(a);
   else{
     main.innerHTML='<div class="empty"><h3>Загружаем фильмографию…</h3></div>';
     loadActor(r.id).then(result=>{if(result&&route().view==='actor'&&route().id===r.id)render()}).catch(()=>{if(route().view==='actor'&&route().id===r.id)main.innerHTML='<div class="empty"><h3>Не удалось загрузить фильмографию</h3><button data-actor-retry>Повторить</button></div>'});
   }
  }
  else if(r.view==='wishlist')renderWishlist();
  else renderCatalog();
  document.title=(r.view==='detail'&&filmById(r.id)?filmById(r.id).title+' · ':r.view==='actor'&&actorSummary(r.id)?actorSummary(r.id).name+' · ':r.view==='wishlist'?'Пожелания · ':'')+'Смотрим вместе';
}
const rotationInterval=10000, reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
let slideId=null, carouselTimer=null, carouselPaused=reducedMotion.matches, carouselHover=false, carouselVisible=true, carouselObserver=null, swipe=null, suppressClickUntil=0;
const carouselOrder=shuffleCatalog(catalog);
function featuredFilms(){return featuredCatalog(carouselOrder,state)}
function stopCarousel(){clearTimeout(carouselTimer);carouselTimer=null;carouselObserver?.disconnect();carouselObserver=null;carouselHover=false;carouselVisible=true;swipe=null}
function updateRotationButton(){
  const b=$('[data-carousel-toggle]');if(!b)return;
  b.textContent=carouselPaused?'▶':'Ⅱ';b.setAttribute('aria-label',carouselPaused?'Запустить карусель':'Поставить карусель на паузу');
  b.title=carouselPaused?'Запустить карусель':'Пауза';
}
function scheduleCarousel(){
  clearTimeout(carouselTimer);carouselTimer=null;
  if(carouselPaused||carouselHover||!carouselVisible||document.hidden||route().view!=='catalog'||modal.open||lightbox.open||releaseDialog.open||!$('[data-carousel]')||featuredFilms().length<2)return;
  carouselTimer=setTimeout(()=>moveSlide(1,false),rotationInterval);
}
function pauseCarousel(){carouselPaused=true;updateRotationButton();scheduleCarousel()}
function selectSlide(index,manual=false){
  const area=$('[data-carousel]');if(!area)return;
  const slides=[...area.querySelectorAll('[data-carousel-slide]')];
  if(!slides.length)return;
  const selected=(index+slides.length)%slides.length;slideId=slides[selected].dataset.carouselSlide;
  slides.forEach((s,i)=>{const active=i===selected;s.classList.toggle('is-current',active);s.inert=!active;s.setAttribute('aria-hidden',String(!active))});
  area.querySelectorAll('[data-carousel-index]').forEach((b,i)=>{b.setAttribute('aria-current',String(i===selected))});
  if(manual)pauseCarousel();else scheduleCarousel();
}
function moveSlide(delta,manual=true){
  const slides=[...document.querySelectorAll('[data-carousel-slide]')];const i=slides.findIndex(s=>s.dataset.carouselSlide===slideId);selectSlide(i+delta,manual)
}
function averageBadge(id,hero=false){
 const {count,average}=shared?averageRating(state,id):{count:0,average:null};
 const marker=hero?' data-hero-rating="'+esc(id)+'"':'';
 if(!count&&!hero)return '';
 const label=count?count+' '+ratingLabel(count):'';
 return `<span class="average-badge ${hero?'hero-rating':'poster-rating'}"${marker}${count?'':' hidden'}${count?' aria-label="Общий рейтинг '+esc(formatAverageRating(average))+' из 10, '+esc(label)+'" title="Общий рейтинг: '+esc(formatAverageRating(average))+' из 10, '+esc(label)+'"':''}>${count?`<span class="average-star" aria-hidden="true">★</span><strong>${esc(formatAverageRating(average))}</strong><small>${esc(label)}</small>`:''}</span>`;
}
function refreshHeroRatings(){document.querySelectorAll('[data-hero-rating]').forEach(el=>{el.outerHTML=averageBadge(el.dataset.heroRating,true)})}
function hero(){
  const films=featuredFilms();
  if(!films.length){slideId=null;return '<section class="panel"><div class="eyebrow">НАША ПОЛКА</div><h2>Всё уже просмотрено!</h2><p class="hint">Добавьте новое пожелание, чтобы найти следующую дораму.</p></section>'}
  if(!films.some(f=>f.id===slideId))slideId=films[0].id;
  const slides=films.map((f,i)=>{
    const s=getStatus(state,f.id),active=f.id===slideId;
    return `<div class="hero-slide ${active?'is-current':''}" data-carousel-slide="${esc(f.id)}" role="group" aria-roledescription="слайд" aria-label="${i+1} из ${films.length}: ${esc(f.title)}" aria-hidden="${!active}" ${active?'':'inert'}>${backdropImg(f,'class="hero-art" '+(active?'fetchpriority="high"':'loading="lazy"'))}
    <div class="hero-copy"><div class="eyebrow">◈ &nbsp; СЕГОДНЯ НА ПОЛКЕ</div><div class="hero-heading"><h1>${esc(f.title)}</h1>${averageBadge(f.id,true)}</div><p class="sub">${esc(f.year||'Год уточняется')} · ${esc(f.country)} · ${seriesPartsLabel(f)||(f.type==='Фильм'?'Фильм':f.episodes?f.episodes+' серий':'Сериал')}</p><p>${esc(f.description)}</p><div class="hero-actions"><button class="primary" data-film="${f.id}">▶ &nbsp; Подробнее</button><button class="secondary ${s==='want'?'secondary-mode':''}" data-hero-want="${f.id}">${s==='want'?'✓ В моём списке':s==='none'?'+ Хочу посмотреть':labels[s]}</button></div></div></div>`
  }).join('');
  const controls=films.length>1?`<div class="carousel-controls"><button type="button" class="carousel-step" data-carousel-prev aria-label="Предыдущая карточка">‹</button><div class="carousel-dots" role="group" aria-label="Выбрать карточку">${films.map((f,i)=>`<button type="button" data-carousel-index="${i}" aria-label="${esc(f.title)}" aria-current="${f.id===slideId}"><span></span></button>`).join('')}</div><button type="button" class="carousel-step" data-carousel-next aria-label="Следующая карточка">›</button><button type="button" class="carousel-step carousel-toggle" data-carousel-toggle></button></div>`:'';
  return `<section class="hero carousel ${controls?'has-controls':''}" data-carousel aria-label="Рекомендуем из нашей полки" aria-roledescription="карусель">${slides}${controls}</section>`
}
function initCarousel(){
  const area=$('[data-carousel]');if(!area)return;
  area.addEventListener('mouseenter',()=>{carouselHover=true;scheduleCarousel()});area.addEventListener('mouseleave',()=>{carouselHover=false;scheduleCarousel()});
  area.addEventListener('focusin',e=>{if(!e.target.matches('[data-carousel-toggle]'))pauseCarousel()});
  area.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'||e.pointerType==='pen'){swipe={x:e.clientX,y:e.clientY,id:e.pointerId};if(!e.target.closest('[data-carousel-toggle]'))pauseCarousel()}});
  area.addEventListener('pointerup',e=>{if(!swipe||swipe.id!==e.pointerId)return;const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;swipe=null;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.3){suppressClickUntil=Date.now()+500;moveSlide(dx<0?1:-1,true)}});
  area.addEventListener('pointercancel',()=>{swipe=null});
  area.addEventListener('click',e=>{if(Date.now()<suppressClickUntil){e.stopImmediatePropagation();e.preventDefault()}},true);
  if('IntersectionObserver' in window){carouselObserver=new IntersectionObserver(([entry])=>{carouselVisible=entry.isIntersecting;scheduleCarousel()},{threshold:.25});carouselObserver.observe(area)}
  updateRotationButton();scheduleCarousel();
}
reducedMotion.addEventListener('change',e=>{if(e.matches)pauseCarousel()});
document.addEventListener('visibilitychange',scheduleCarousel);
const PAGE_SIZE=24;
let gridObserver=null, gridResults=[], gridRendered=0;
function stopGridObserver(){gridObserver?.disconnect();gridObserver=null}
function renderCatalog(){
  stopCarousel();stopGridObserver();
  const genres=[...new Set(catalog.flatMap(f=>f.genres))].sort((a,b)=>a.localeCompare(b,'ru'));
  main.innerHTML=`<div class="demo-banner">${shared?'<span><strong>Закрытый круг</strong> · Общая фильмотека</span><button class="text-btn" data-refresh>Обновить</button>':'<span><strong>Локальный режим</strong> · Данные только в этом браузере</span><button class="text-btn" data-info>Что это значит?</button>'}</div>${hero()}
  <div class="section-head"><div><div class="eyebrow">НАША КОЛЛЕКЦИЯ</div><h2>Что посмотрим?</h2><p id="result-count"></p></div><label class="search"><span aria-hidden="true">⌕</span><span class="sr">Найти фильм, сериал или актёра</span><input id="search" type="search" placeholder="Название, жанр, актёр…" value="${esc(filters.query)}" autocomplete="off"></label></div>
  <div class="filters" aria-label="Фильтры"><div role="group" aria-label="Мои статусы">${[['all','Все'],['watched','Просмотрено'],['want','Хочу посмотреть'],['watching','Смотрю'],['unwatched','Не просмотрено']].map(([k,l])=>`<button class="filter ${filters.status===k?'active':''}" aria-pressed="${filters.status===k}" data-filter="${k}">${l}</button>`).join(' ')}</div><label class="sr" for="genre">Жанр</label><select id="genre"><option value="all">Все жанры</option>${genres.map(g=>`<option value="${esc(g)}" ${filters.genre===g?'selected':''}>${esc(g)}</option>`).join('')}</select>${shared?`<label class="sr" for="rating-sort">Сортировка каталога</label><select id="rating-sort" aria-label="Сортировка каталога">${[['default','По умолчанию'],['rating-desc','Рейтинг ↓'],['rating-asc','Рейтинг ↑']].map(([value,label])=>`<option value="${value}" ${filters.sort===value?'selected':''}>${label}</option>`).join('')}</select>`:''}<button class="secondary smallbtn" data-new-wish>＋ Предложить фильм</button></div>
  <div class="grid" id="grid"></div><div class="catalog-more" id="catalog-more" hidden><button type="button" class="secondary" data-load-more>Показать ещё</button><span id="grid-progress" aria-live="polite"></span></div>`;renderGrid();initCarousel();
}
function cardMarkup(f){
    const s=getStatus(state,f.id), cs=state.comments.filter(c=>c.film===f.id), people=Object.keys(profiles).filter(p=>getStatus(state,f.id,p)!=='none');
    return `<article class="card"><button class="poster-link" data-film="${f.id}" aria-label="Открыть ${esc(f.title)}">${posterImg(f,f.title,'loading="lazy" decoding="async"')||'<span class="poster-placeholder">'+esc(f.title)+'</span>'}${s==='none'?'':`<span class="badge ${s}">${esc(labels[s])}</span>`}${averageBadge(f.id)}</button><div class="card-body"><button class="card-title" data-film="${f.id}">${esc(f.title)}</button><div class="meta">${esc(f.year||'Год уточняется')} · ${seriesPartsLabel(f)||(f.type==='Фильм'?'Фильм':f.episodes?f.episodes+' сер.':'Сериал')} · ${esc(f.genres[0]||'')}</div><div class="chatter"><span class="mini-avatars">${people.map(avatar).join('')}</span><span>${cs.length?'💬 '+cs.length:'Без обсуждения'}</span></div></div></article>`
}
function appendGrid(){
  const grid=$('#grid'),more=$('#catalog-more');if(!grid||!more)return;
  const batch=gridResults.slice(gridRendered,gridRendered+PAGE_SIZE);
  if(batch.length){grid.insertAdjacentHTML('beforeend',batch.map(cardMarkup).join(''));gridRendered+=batch.length}
  more.hidden=gridRendered>=gridResults.length;$('#grid-progress').textContent='Показано '+gridRendered+' из '+gridResults.length;
  if(more.hidden)stopGridObserver();
}
function renderGrid(preserveCount=false){
  const grid=$('#grid');if(!grid)return;
  stopGridObserver();const oldCount=preserveCount?gridRendered:0;gridResults=filterCatalog(catalogByNewestAddition,state,shared?filters:{...filters,sort:"default"});
  $('#result-count').textContent='В коллекции '+catalog.length+' · найдено '+gridResults.length;
  gridRendered=0;grid.innerHTML='';
  if(!gridResults.length){grid.innerHTML='<div class="empty"><h3>Ничего не нашли</h3><p>Попробуйте другое название или снимите фильтры.</p><button class="secondary" data-reset-filters>Сбросить фильтры</button></div>';$('#catalog-more').hidden=true;return}
  appendGrid();while(gridRendered<oldCount&&gridRendered<gridResults.length)appendGrid();
  if(gridRendered<gridResults.length&&'IntersectionObserver' in window){gridObserver=new IntersectionObserver(([entry])=>{if(entry.isIntersecting)appendGrid()},{rootMargin:'400px'});gridObserver.observe($('#catalog-more'))}
}
const providerIcons={'Кинопоиск':'К','Okko':'◉','Иви':'и','Wink':'W','PREMIER':'P','viju':'v','Netflix':'N','WeTV':'W','Viki':'V'};
function providerButton(option,compact=false){
 const href=safeUrl(option.url),label=option.label;if(!href||option.playable!==true)return '';
 const title=option.season?label+' · '+option.season+' сезон':label;
 const name=compact?title:'Смотреть · '+title;
 const privateIcon=option.private&&driveMode&&!driveNeedsAuth&&drive.connected?drive.privateIcons[label]:null;
 const initial=Array.from(label||'•')[0].toLocaleUpperCase('ru');
 const icon=validPrivateIcon(privateIcon)?`<img class="private-provider-icon" src="${esc(privateIcon)}" alt="" data-icon-fallback="${esc(initial)}">`:esc(Object.hasOwn(providerIcons,label)?providerIcons[label]:initial);
 return `<a href="${esc(href)}" class="secondary provider-button" target="_blank" rel="noopener noreferrer" title="${esc((option.private?'Личная закладка. ':'')+(option.note||''))}" aria-label="${esc('Смотреть · '+title)}"><span class="provider-icon provider-${Object.keys(providerIcons).indexOf(label)}" aria-hidden="true">${icon}</span>${esc(name)} ↗</a>`
}
function watchOptions(f){
 const options=confirmedWatchLinks(f.id);
 const buttons=options.length?options.map(x=>`<div class="watch-option">${providerButton(x)}<small>${esc(x.note||'')}</small></div>`).join(''):'<p class="hint">Подтверждённого российского сервиса пока не нашли.</p>';
 return buttons+(f.officialPage?external(f.officialPage,'Карточка на Apple TV (Корея)'):'');
}
const extraTrailerIcons={
 'Viki':{mark:'V',color:'viki'},
 'Dailymotion':{mark:'d',color:'dailymotion'},
 'LeTV':{mark:'Le',color:'letv'},
 'Cine21':{mark:'C21',color:'cine21'}
};
function externalTrailerButton(t){
 const url=safeUrl(t.url);if(!url)return '';
 const provider=t.provider?.includes('Dailymotion')?'Dailymotion':t.provider||'Видео';
 const label=t.label.includes(provider)?t.label:t.label+' · '+provider;
 const known=Object.hasOwn(providerIcons,provider),extra=Object.hasOwn(extraTrailerIcons,provider)?extraTrailerIcons[provider]:null;
 const mark=known?providerIcons[provider]:extra?.mark||Array.from(provider)[0];
 const color=known?'provider-'+Object.keys(providerIcons).indexOf(provider):extra?'trailer-icon-'+extra.color:'';
 return `<a href="${esc(url)}" class="secondary provider-button trailer-button" target="_blank" rel="noopener noreferrer" title="${esc(t.provider||provider)}"><span class="provider-icon ${color}" aria-hidden="true">${esc(mark)}</span><span class="trailer-label">${esc(label)}</span><span class="trailer-external-arrow" aria-hidden="true">↗</span></a>`;
}
function quickWatch(f){
 const providers=confirmedWatchLinks(f.id).map(x=>providerButton(x,true)).join('');
 const videos=trailerOptions(f.id).map(t=>`<button type="button" class="secondary provider-button trailer-button" data-trailer="${esc(f.id)}" data-trailer-lang="${t.language}" data-video-id="${esc(t.id)}"><span class="provider-icon youtube-icon" aria-hidden="true"><span></span></span><span class="trailer-label">${esc(t.label)} · YouTube</span></button>`).join('')+externalTrailerOptions(f).map(externalTrailerButton).join('');
 return providers+(videos?`<div class="trailer-row" role="group" aria-label="Трейлеры и фрагменты">${videos}</div>`:'');
}
function ratingSummary(id){const rating=getRating(state,id);return `<span>Моя оценка</span><strong class="rating-score${rating?' rated':''}">${rating?'★ '+rating+'/10':'☆ Оценить'}</strong><span class="rating-caret" aria-hidden="true">▾</span>`}
function ratingMarkup(id){const rating=getRating(state,id);return `<details class="rating-editor" id="rating-editor"><summary id="rating-summary">${ratingSummary(id)}</summary><div class="rating-picker" role="group" aria-label="Оценка от 1 до 10">${Array.from({length:10},(_,i)=>i+1).map(n=>`<button type="button" class="rating-option${n===rating?' selected':''}" data-rating-value="${n}" data-rating-film="${esc(id)}" aria-label="Оценить на ${n} из 10" aria-pressed="${n===rating}">${n}</button>`).join('')}<button type="button" class="text-btn rating-reset" data-rating-value="0" data-rating-film="${esc(id)}" ${rating?'':'disabled'}>Сбросить</button></div></details>`}
function refreshViewingLinks(){const r=route();if(r.view!=='detail')return;const f=filmById(r.id);if(!f)return;const quick=$('.status-wrap'),options=$('.watch-options');if(quick)quick.innerHTML=quickWatch(f);if(options)options.innerHTML=watchOptions(f)}
function refreshRating(id,close=false){
 const editor=$('#rating-editor');if(!editor||route().view!=='detail'||route().id!==id)return;
 const rating=getRating(state,id);$('#rating-summary').innerHTML=ratingSummary(id);
 for(const b of editor.querySelectorAll('.rating-option')){const selected=Number(b.dataset.ratingValue)===rating;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected))}
 const reset=$('.rating-reset',editor);if(reset)reset.disabled=!rating;
 if(close){editor.open=false;$('#rating-summary').focus()}
}
async function updateRating(id,value){
 if(!isRating(value)||route().view!=='detail'||route().id!==id||busy)return;
 const editor=$('#rating-editor');if(!editor?.open)return;
 if(getRating(state,id)===value){refreshRating(id,true);return}
 const done=()=>{if(route().view==='detail'&&route().id===id){refreshRating(id,true);renderWatchers(id)}toast(value?'Оценка сохранена':'Оценка снята')};
 if(shared){
  editor.querySelectorAll('button').forEach(b=>b.disabled=true);
  const ok=await remoteAction({type:'rating',film:id,rating:value},done);
  if(editor.isConnected){editor.querySelectorAll('.rating-option').forEach(b=>b.disabled=false);refreshRating(id,ok)}
 }else if(setRating(state,id,value)){persist();done()}
}
function currentActorFavorites(){
 if(!shared)return readGuestFavorites(localStorage);
 return driveMode&&me&&!driveNeedsAuth&&drive.connected&&state.profile===me.id?normalizeFavoriteIds(state.favoriteActorIds):null;
}
const favoriteHeart='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 20.5 4.7 13.3C-1 7.6 6.9 1.4 12 7c5.1-5.6 13 0.6 7.3 6.3L12 20.5Z"/></svg>';
const favoriteMark='<span class="actor-favorite-mark" aria-label="Любимый актёр">'+favoriteHeart+'</span>';
function favoriteCastBadge(f){
 const ids=currentActorFavorites(),favorites=ids&&favoriteActorsForFilm(f,actors,ids);
 if(!favorites?.length)return '';
 const count=favorites.length,label=count===1?'1 любимый актёр':count+' любимых актёра';
 return '<div class="favorite-cast-badge" aria-label="Любимые актёры: '+count+'">'+favoriteMark+'<strong>'+esc(label)+'</strong><span class="favorite-cast-names">'+favorites.map(a=>'<span>'+esc(a.name)+favoriteMark+'</span>').join(', ')+'</span></div>';
}
function eveFavoriteHeading(count){
 if(!count)return '<strong>В ролях:</strong>';
 const label=count===1?'1 любимый актёр':count+' любимых актёра';
 return '<strong class="actor-cast-heading">В ролях <span class="favorite-cast-count"><span aria-hidden="true">·</span><span class="actor-favorite-mark" aria-hidden="true">'+favoriteHeart+'</span><span>'+esc(label)+'</span></span></strong>';
}
// Use only exact provider work credits to complete the visible catalog cast.
const allActorIds=actors.map(a=>a.id);
function verifiedCatalogCast(f){
 const confirmed=favoriteActorsForFilm(f,actors,allActorIds);
 const mapped=actorCastByFilm[f.id],registry=actorCatalogMembers[f.id],seen=new Set(),members=[];
 const add=(name,actorId=null)=>{
  if(typeof name!=='string'||!name.trim())return;
  if(actorId&&seen.has(actorId))return;
  if(actorId)seen.add(actorId);
  members.push({name,actorId});
 };
 if(registry)for(const row of registry){add(row.name,isActorId(row.actorId)?row.actorId:null)}
 else if(mapped)for(const id of mapped){const a=actorSummary(id);if(a)add(a.name,a.id)}
 else for(const name of f.cast||[]){const a=favoriteActorForCastName(name,confirmed);add(name,a?.id||null)}
 for(const a of confirmed)if(!seen.has(a.id))add(a.name,a.id);
 return members;
}
function actorLine(f){
 if(f.type==='Шоу'&&f.participantGroups?.length){
  const count=f.participantGroups.reduce((total,g)=>total+g.names.length,0);
  return '<div class="actor-line"><strong>Участники:</strong> '+esc(count)+(count!==f.cast.length?' записей по сезонам':'')+' <button type="button" class="actor-link participant-link" data-show-participants>Список участников <span aria-hidden="true">↓</span></button></div>';
 }
 const ids=actorCatalogMembers[f.id]||actorCastByFilm[f.id],favIds=currentActorFavorites(),favorites=favIds?favoriteActorsForFilm(f,actors,favIds):[];
 const cast=verifiedCatalogCast(f),marked=new Set(favorites.map(a=>a.id));
 if(ids||cast.some(a=>a.actorId)){const header=eveFavoriteHeading(cast.filter(a=>marked.has(a.actorId)).length);return '<div class="actor-line actor-line-pilot">'+header+'<div class="actor-cast-links">'+cast.map(a=>a.actorId?'<button type="button" class="actor-link" data-actor="'+esc(a.actorId)+'" data-actor-from="'+esc(f.id)+'" aria-label="Фильмография '+esc(a.name)+'">'+esc(a.name)+(marked.has(a.actorId)?favoriteMark:'')+' <span aria-hidden="true">↗</span></button>':'<span class="actor-cast-unlinked">'+esc(a.name)+'</span>').join('')+'</div></div>'}
 return cast.length?'<div class="actor-line"><strong>'+(f.type==='Шоу'?'Участники:':'В ролях:')+'</strong> '+cast.map(a=>esc(a.name)+(marked.has(a.actorId)?favoriteMark:'')).join(', ')+'</div>':f.type==='Шоу'?'':'<div class="actor-line"><strong>В ролях:</strong> Уточняется</div>';
}
function favoriteActorLine(f){return (f.id==='61812'||actorCatalogMembers[f.id]||verifiedCatalogCast(f).some(a=>a.actorId)?'':favoriteCastBadge(f))+actorLine(f)}
function actorFavoriteButton(a){
 const ids=currentActorFavorites(),unavailable=ids===null,pressed=!!ids?.includes(a.id);
 const title=unavailable?'Подключите Google Диск снова':pressed?'Убрать из избранного':'Добавить в избранное';
 return '<button type="button" class="actor-favorite-button" data-actor-favorite="'+esc(a.id)+'" aria-label="Избранное: '+esc(a.name)+'" aria-pressed="'+pressed+'" title="'+esc(title)+'"'+(unavailable?' disabled':'')+'>'+favoriteHeart+'</button>';
}
function sameCreditSource(a,b){
 try{
  const x=new URL(a),y=new URL(b);
  const host=u=>u.hostname.replace(/^www\./,'');
  if(host(x)!==host(y)||x.pathname.replace(/\/$/,'')!==y.pathname.replace(/\/$/,''))return false;
  if(host(x)==='koreanfilm.or.kr'&&x.searchParams.get('movieCd'))return x.searchParams.get('movieCd')===y.searchParams.get('movieCd');
  return x.search===y.search;
 }catch{return false}
}
function creditCastEntry(c){const key=exactCreditKey(c);const local=actorById(route().id)?.creditCasts?.[key],existing=actorCreditCasts[key];return local?{...existing,...local}:existing}
function creditDetailEntry(a,c){return actorCreditDetails[a.id]?.[c.key]||a.creditDetails?.[c.key]||{}}
function verifiedCreditCast(c){
 const exact=exactCreditKey(c),own=actorCreditInCatalog(c,catalog);
 if(exact&&own&&exactFilmKey(own)===exact)return {members:verifiedCatalogCast(own),sources:[],note:'',linked:true};
 if(!exact)return {members:[],sources:[],note:'Актёрский состав не подтверждён.'};
 const verified=favoriteActorsForCredit(c,actors,allActorIds),entry=creditCastEntry(c);
 const members=[],seen=new Set(),names=new Set();
 const normal=name=>String(name||'').normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}]+/gu,'');
 for(const row of Array.isArray(entry?.cast)?entry.cast:[]){
  const name=typeof row?.name==='string'?row.name.trim():typeof row?.original==='string'?row.original.trim():'';
  if(!name)continue;
  const personId=String(row.pilotActorId||row.tvmazeId||row.actorId||'').replace(/^tvmaze:/,'');
  const pilot=verified.find(a=>a.id===personId||(row.koficPersonId&&a.koficPersonId===row.koficPersonId))||(!personId&&!row.koficPersonId?favoriteActorForCastName(name,verified):null);
  const label=pilot?.name||name;
  if((pilot&&seen.has(pilot.id))||names.has(normal(label)))continue;
  if(pilot)seen.add(pilot.id);names.add(normal(label));members.push({name:label,actorId:pilot?.id||null});
 }
 for(const a of verified)if(!seen.has(a.id)){
  const existing=members.find(x=>normal(x.name)===normal(a.name));
  if(existing&&!existing.actorId)existing.actorId=a.id;
  else if(!existing)members.push({name:a.name,actorId:a.id});
  seen.add(a.id);
 }
 let sources=Array.isArray(entry?.sources)?entry.sources.filter(x=>x?.url&&x?.label):[];
 if(!sources.length&&entry?.source)sources=[{url:entry.source,label:c.provider==='tvmaze'?'TVmaze: актёрский состав':'KOFIC: актёрский состав'}];
 sources=sources.filter(x=>!sameCreditSource(x.url,c.url));
 let note=!entry?.cast?.length?'Другой состав пока не подтверждён.':entry.complete===false&&(entry.cast.length<=1||/источник недоступен|только подтверждён/i.test(entry.scope||''))?'Остальной состав пока не подтверждён.':entry.complete===false||Number(entry.castTotal)>entry.cast.length?'Показан подтверждённый состав; список может быть неполным.':'';
 if(typeof entry?.scope==='string'&&/разные сезоны|два сезона|несколько сезонов|разные эпизоды|озвучивание/.test(entry.scope))note=entry.scope;
 if(isAnthologyCredit(c))note='В одной антологии, не обязательно в одном эпизоде.';
 return {members,sources,note,linked:false,episodeCasts:Array.isArray(entry?.episodeCasts)?entry.episodeCasts:[]};
}
function favoriteCreditMarkup(c,verifiedCast=null){
 const ids=currentActorFavorites(),favorites=ids?new Set(favoriteActorsForCredit(c,actors,ids).map(a=>a.id)):new Set();
 const {members,sources,note,linked,episodeCasts=[]}=verifiedCast||verifiedCreditCast(c),count=members.filter(a=>favorites.has(a.actorId)).length;
 const label=count===1?'1 любимый актёр':count+' любимых актёра';
 const heading='<div class="actor-credit-cast-label credit-favorites-label'+(count?' has-favorites':'')+'"><strong>В ролях'+(count?'':':')+'</strong>'+(count?'<span class="actor-credit-cast-count"><span aria-hidden="true">·</span>'+favoriteMark+'<span>'+esc(label)+'</span></span>':'')+'</div>';
 const castList=items=>'<ul class="actor-credit-cast-list">'+items.map(a=>'<li class="actor-credit-cast-person">'+esc(a.name)+(favorites.has(a.actorId)?favoriteMark:'')+'</li>').join('')+'</ul>';
 const visible=linked?members:members.filter((a,i)=>i<6||favorites.has(a.actorId));
 const more=members.filter(a=>!visible.includes(a));
 const names=members.length?castList(visible)+(more.length?'<details class="actor-credit-cast-more"><summary>Ещё '+more.length+'</summary>'+castList(more)+'</details>':''):'<p class="credit-favorites-note">Актёрский состав уточняется.</p>';
 // Anthologies have separate episode casts, never a fictional combined cast.
 const episodeNames=episodeCasts.length?'<details class="actor-credit-cast-more actor-credit-episode-casts"><summary>Актёры отдельных выпусков</summary>'+episodeCasts.map(ep=>{
  const members=(Array.isArray(ep.cast)?ep.cast:[]).filter(a=>typeof a.name==='string'&&a.name.trim()).map(a=>{
   const id=String(a.pilotActorId||a.tvmazeId||a.actorId||'').replace(/^tvmaze:/,'');
   const confirmed=allActorIds.includes(id)&&favoriteActorsForCredit(c,actors,[id]).length>0;
   return {name:confirmed?actorSummary(id)?.name||a.name:a.name,actorId:confirmed?id:null};
  });
  return '<div class="actor-credit-episode-cast"><strong>'+esc(ep.title||'Выпуск')+(ep.airdate?' · '+esc(ep.airdate):'')+'</strong>'+castList(members)+'</div>';
 }).join('')+'</details>':'';
 const visibleNote=!members.length||isAnthologyCredit(c)||/разные сезоны|два сезона|несколько сезонов|разные эпизоды|озвучивание|Остальной состав пока не подтверждён/.test(note||'')?note:'';
 return heading+names+(visibleNote?'<small class="credit-favorites-note">'+esc(visibleNote)+'</small>':'')+episodeNames+(ids===null?'<small class="credit-favorites-unavailable">Избранное доступно после входа</small>':'');
}
function refreshActorFavorites(){
 const r=route();
 if(r.view==='detail'){const f=filmById(r.id),el=main.querySelector('[data-favorite-actor-line]');if(f&&el){const html=favoriteActorLine(f);if(el.innerHTML!==html)el.innerHTML=html}return}
 const a=r.view==='actor'?actorById(r.id):null;if(!a)return;
 const button=main.querySelector('[data-actor-favorite]');
 if(button){const ids=currentActorFavorites(),pressed=!!ids?.includes(a.id);
  button.setAttribute('aria-pressed',String(pressed));button.title=ids===null?'Подключите Google Диск снова':pressed?'Убрать из избранного':'Добавить в избранное';button.disabled=ids===null}
 for(const el of main.querySelectorAll('[data-credit-favorites]')){
  const c=a.credits.find(x=>x.key===el.dataset.creditFavorites);if(!c)continue;
  const html=favoriteCreditMarkup(c);if(el.innerHTML!==html)el.innerHTML=html;
 }
}
async function toggleActorFavorite(id,button){
 if(busy||route().view!=='actor'||route().id!==id||!actorById(id))return;
 const ids=currentActorFavorites();if(ids===null){openDriveDialog();return}
 const favorite=!ids.includes(id);
 if(!shared){
  if(writeGuestFavorites(localStorage,setFavoriteId(ids,id,favorite))){refreshActorFavorites();toast(favorite?'Добавлено в избранное':'Удалено из избранного')}
  else toast('Не удалось сохранить избранное в браузере');
  return;
 }
 button.disabled=true;
 await remoteAction({type:'actor-favorite',actorId:id,favorite},()=>{refreshActorFavorites();toast(favorite?'Добавлено в избранное':'Удалено из избранного')});
 if(button.isConnected)refreshActorFavorites();
}
let actorViewId=null,actorFilter='all',actorSort='significance';
function actorDate(date){try{return new Date(date+'T12:00:00Z').toLocaleDateString('ru-RU',{year:'numeric',month:'long',day:'numeric',timeZone:'UTC'})}catch{return 'Уточняется'}}
function actorActionMarkup(c){
 const own=actorCreditInCatalog(c,catalog);
 if(own)return '<button type="button" class="actor-open-card" data-film="'+esc(own.id)+'">В коллекции <span aria-hidden="true">→</span></button>';
 if(pendingActorWish(state.wishes,c.key))return '<span class="actor-request-queued" role="status">✓ В пожеланиях</span>';
 if(!shared||!me||driveNeedsAuth)return '<button type="button" class="actor-request-button" data-actor-request="'+esc(c.key)+'" title="Войти через Google, чтобы создать общую заявку">＋ В пожелания</button>';
 return '<button type="button" class="actor-request-button" data-actor-request="'+esc(c.key)+'" aria-label="Добавить в пожелания '+esc(c.title)+'">＋ В пожелания</button>';
}
function actorCreditPlot(synopsis,unavailable=false){
 if(!synopsis&&!unavailable)return '';
 let text='';
 if(synopsis){
  const words=synopsis.trim().split(/\s+/);
  // Keep the entire short synopsis visible. Longer summaries have a natural
  // word-boundary preview, with the original full description available locally.
  if(synopsis.length>650){
   let preview='';for(const word of words){if((preview+' '+word).length>450)break;preview+=(preview?' ':'')+word}
   text='<details class="actor-credit-plot"><summary><span class="actor-credit-plot-preview">'+esc(preview)+'…</span><span class="actor-credit-plot-toggle"><span class="plot-more">Подробнее</span><span class="plot-less">Свернуть</span> <span aria-hidden="true">⌄</span></span></summary><p>'+esc(synopsis)+'</p></details>';
   return '<div class="actor-credit-story"><h4>Сюжет</h4>'+text+'</div>';
  }
  text='<p class="actor-credit-plot-text">'+esc(synopsis)+'</p>';
 }
 return '<div class="actor-credit-story">'+(synopsis||unavailable?'<h4>Сюжет</h4>':'')+text+(!synopsis&&unavailable?'<p class="actor-credit-plot-unavailable">Сюжет не подтверждён в доступных источниках.</p>':'')+'</div>';
}
function actorExplicitRole(detail){
 return /^(Главная роль|Небольшая роль|Второстепенная роль|Эпизодическая роль)(?:[.;]|$)/.exec(detail?.roleDetail||'');
}
function actorEffectiveRoleKind(c,a){
 const detail=creditDetailEntry(a,c);
 if(detail?.roleKind&&Object.hasOwn(actorRoleLabels,detail.roleKind))return detail.roleKind;
 const label=actorExplicitRole(detail)?.[1];
 return label==='Главная роль'?'lead':label==='Второстепенная роль'?'support':label==='Эпизодическая роль'?'guest':c.roleKind;
}
function actorCreditMarkup(c,a){
 const own=actorCreditInCatalog(c,catalog),entry=creditCastEntry(c),title=own?.title||entry?.titleRu||c.title,poster=own?.poster||entry?.posterUrl||c.poster,verifiedCast=verifiedCreditCast(c);
 const creditPosterAlternatives=own?[]:[...(entry?.posterAlternatives||[]),...(c.posterOriginal&&c.posterOriginal!==poster?[{url:c.posterOriginal,caption:title,sourceLabel:'TVmaze: оригинал',sourceUrl:c.url}]:[]),...(entry?.posterUrl&&c.poster&&c.poster!==poster?[{url:c.poster,caption:title,sourceLabel:c.provider==='kofic'?'KOFIC / KOBIS':'TVmaze',sourceUrl:c.url}]:[])];
 const originalPoster=mediaAttrs(creditPosterAlternatives,'credit-poster');
 const previewUrls=!own&&Array.isArray(entry?.posterPreviewUrls)?entry.posterPreviewUrls.filter(imageUrl):[];
 const posterPreviewAttr=previewUrls.length?' data-credit-poster-preview-urls="'+esc(JSON.stringify(previewUrls))+'"':'';
 const detail=creditDetailEntry(a,c),roleName=detail.roleName||c.role;
 // An explicit, source-backed role category in the research is different
 // from a membership record. Never turn 'main cast' into 'leading role'.
 const explicitRole=actorExplicitRole(detail);
 const roleLabel=(detail.roleKind&&actorRoleLabels[detail.roleKind])||explicitRole?.[1]||(c.roleKind==='unknown'&&(roleName||detail.roleDetail)?'Тип роли не уточнён':actorRoleLabels[c.roleKind]||actorRoleLabels.unknown);
 const roleKind=actorEffectiveRoleKind(c,a);
 const roleDetail=explicitRole?(detail.roleDetail||'').slice(explicitRole[0].length).trim():detail.roleDetail;
 const rating=Number.isFinite(c.rating)?'<span class="actor-rating" title="Рейтинг TVmaze">★ '+esc(c.rating.toLocaleString('ru-RU',{maximumFractionDigits:1}))+'<small>/10</small></span>':'<span class="actor-rating unrated">Без рейтинга</span>';
 return '<article class="card actor-credit'+(own?' in-library':'')+'" data-credit-key="'+esc(c.key)+'"><div class="actor-credit-poster"><span aria-hidden="true">'+esc(title)+'</span>'+img(poster,title,'loading="lazy" decoding="async"'+originalPoster+posterPreviewAttr)+'</div><div class="card-body actor-credit-content"><div class="actor-credit-head"><span class="actor-credit-type">'+esc(c.kind==='movie'?'Фильм':'Сериал')+' · '+esc(c.year||'Год уточняется')+'</span></div><h3 class="card-title">'+esc(title)+'</h3>'+(title!==c.title?'<p class="actor-credit-original">'+esc(c.title)+'</p>':'')+'<p class="actor-credit-role"><span class="actor-role-pill '+esc(roleKind)+'">'+esc(roleLabel)+'</span>'+(roleName?' <span class="actor-credit-character"><span class="actor-credit-character-label">'+esc(detail.roleNameLabel||'Персонаж')+':</span> '+esc(roleName)+'</span>':'')+(c.guestEpisodes?' <small> · '+esc(c.guestEpisodes)+' эп.</small>':'')+'</p>'+(!roleName&&roleDetail?'<p class="actor-credit-role-detail">'+esc(roleDetail)+'</p>':'')+'<div class="credit-favorites actor-credit-cast" data-credit-favorites="'+esc(c.key)+'">'+favoriteCreditMarkup(c,verifiedCast)+'</div><div class="actor-credit-actions">'+rating+'<span class="actor-credit-source actor-credit-provider">'+(c.provider==='kofic'?'KOFIC':'TVmaze')+'</span>'+'</div><div class="actor-credit-cta" data-actor-action="'+esc(c.key)+'">'+actorActionMarkup(c)+'</div></div>'+actorCreditPlot(detail.synopsis||own?.description||'',detail.synopsisUnavailable===true)+'</article>';
}
function actorWorks(a){return sortActorCredits(a.credits.filter(c=>actorFilter==='all'||actorFilter==='library'&&actorCreditInCatalog(c,catalog)||actorFilter===c.kind).map(c=>({...c,roleKind:actorEffectiveRoleKind(c,a)})),actorSort)}
let actorPosterObserver=null;
function stopActorPosterObserver(){actorPosterObserver?.disconnect();actorPosterObserver=null}
function actorPosterOrientation(image){
 const frame=image.parentElement,w=image.naturalWidth,h=image.naturalHeight,box=frame?.getBoundingClientRect();
 const landscape=w>h&&h>0;
 let previews=[];try{previews=JSON.parse(image.dataset.creditPosterPreviewUrls||'[]')}catch{}
 const archive=w>0&&previews.some(url=>absoluteImage(url)===absoluteImage(image.currentSrc||image.src));
 image.classList.toggle('credit-poster-archive',archive);
 if(archive)image.title='Небольшое архивное превью; оригинал и источник — внизу страницы';else image.removeAttribute('title');
 image.classList.toggle('credit-poster-landscape',landscape);
 // Crop only a neighbouring aspect ratio (at most about 12% of the image); very tall
 // expanded cards and unusually shaped vertical artwork always keep the full poster.
 const ratio=box?.width&&box.height&&w&&h?(w/h)/(box.width/box.height):0;
 image.classList.toggle('credit-poster-near-fit',!landscape&&ratio>=.88&&ratio<=1.12);
}
function renderActorCredits(a){
 stopActorPosterObserver();
 const list=$('#actor-credits');if(!list)return;const works=actorWorks(a);
 list.innerHTML=works.length?works.map(c=>actorCreditMarkup(c,a)).join(''):'<div class="empty"><h3>В этом разделе пока пусто</h3></div>';
 if('ResizeObserver' in window)actorPosterObserver=new ResizeObserver(entries=>{for(const entry of entries){const image=entry.target.querySelector('img');if(image?.isConnected)actorPosterOrientation(image)}});
 for(const image of list.querySelectorAll('.actor-credit-poster img')){
  const orientation=()=>actorPosterOrientation(image);
  image.addEventListener('load',orientation);if(image.complete)orientation();
  actorPosterObserver?.observe(image.parentElement);
 }
 $('#actor-work-count').textContent='Показано '+works.length+' из '+a.credits.length;
}
function refreshActorActions(){
 const a=actorById(route().id);if(!a)return;
 for(const el of main.querySelectorAll('[data-actor-action]')){
  const c=a.credits.find(x=>x.key===el.dataset.actorAction);if(!c)continue;
  const html=actorActionMarkup(c);if(el.innerHTML!==html){el.innerHTML=html}
 }
 refreshActorFavorites();
}
// The four pilot profiles use the unchanged original TVmaze URLs in the
// existing local image viewer. Captions describe the two different views.
function actorContext(a){
 const requested=filmById(route().from);
 const eligible=f=>f&&verifiedCatalogCast(f).some(x=>x.actorId===a.id);
 const film=eligible(requested)?requested:eligible(filmById('61812'))?filmById('61812'):catalog.find(eligible);
 if(!film)return null;
 const credit=a.credits.find(c=>actorCreditInCatalog(c,catalog)?.id===film.id);
 const row=actorCatalogMembers[film.id]?.find(x=>x.actorId===a.id);
 const eve=film.id==='61812';
 const detail=credit?creditDetailEntry(a,credit):{};
 return {film,role:(eve&&a.eveRole)||row?.role||detail.roleName||credit?.role||'',rolePhoto:row?.rolePhoto||(eve?a.rolePhoto:''),rolePhotoSourceLabel:row?.rolePhotoSourceLabel||'TVmaze',source:row?.source||a.tvmaze};
}
function actorGalleryStills(a){
 const ctx=actorContext(a),title=ctx?(ctx.film.id==='61812'?'В роли в «Скандале Евы»':'В роли: «'+ctx.film.title+'»'):'';
 return [
  {url:a.portrait,caption:'Портрет · '+a.name,title:'Портрет',sourceLabel:a.portraitSourceLabel||'TVmaze'},
  {url:ctx?.rolePhoto,caption:[title,ctx?.role,a.name].filter(Boolean).join(' · '),title,sourceLabel:ctx?.rolePhotoSourceLabel||'Источник кадра'}
 ].filter((im,i,all)=>imageUrl(im.url)&&all.findIndex(x=>x.url===im.url)===i);
}
const photoZoomMarkup='<span class="actor-photo-zoom" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4M8 10.5h5m-2.5-2.5v5"/></svg></span>';
function actorPortraits(a){
 return '<div class="actor-portraits">'+actorGalleryStills(a).map((im,i)=>'<figure class="actor-photo-card"><button type="button" class="'+(im.title==='Портрет'?'actor-portrait':'actor-character-photo')+'" data-actor-photo="'+i+'" data-id="'+esc(a.id)+'" aria-label="'+esc('Увеличить фото: '+im.caption)+'" aria-haspopup="dialog">'+img(im.url,'',i===0?'fetchpriority="high" decoding="async"':'decoding="async"')+''+photoZoomMarkup+'</button><figcaption class="actor-photo-caption">'+esc(im.title)+'</figcaption></figure>').join('')+'</div>';
}
function actorBiographyMarkup(a){
 const bio=a.biography;
 if(!bio?.paragraphs?.length)return '';
 return '<section class="panel actor-biography"><div class="eyebrow">БИОГРАФИЯ</div><h2>Творческий путь</h2>'+bio.paragraphs.map(p=>'<p>'+esc(p)+'</p>').join('')+'</section>';
}
function actorSourceLinks(items){
 const merged=[];
 for(const source of items){
  if(!source?.url||!safeUrl(source.url))continue;
  const existing=merged.find(x=>sameCreditSource(x.url,source.url)),label=String(source.label||'Источник');
  if(existing){if(!existing.labels.includes(label))existing.labels.push(label)}else merged.push({url:source.url,labels:[label]});
 }
 return merged.map(x=>'<li>'+external(x.url,x.labels.join(' · '))+'</li>').join('');
}
function actorPageSources(a){
 const ctx=actorContext(a);
 const profile=[{url:a.tvmaze,label:'TVmaze: профиль'},{url:a.kofic,label:'KOFIC: фильмография'},{url:a.portrait,label:'Оригинал портрета'},{url:ctx?.rolePhoto,label:ctx?.film.id==='61812'?'Оригинал образа в сериале':'Оригинал образа персонажа'},{url:ctx?.source,label:'Источник роли'},...(a.biography?.sources||[])];
 const works=a.credits.map(c=>{
  const own=actorCreditInCatalog(c,catalog),entry=creditCastEntry(c),detail=creditDetailEntry(a,c),cast=verifiedCreditCast(c),title=own?.title||entry?.titleRu||c.title;
  const links=[{url:c.url,label:c.provider==='kofic'?'KOFIC: карточка работы':'TVmaze: карточка работы'},...(detail.sources||[]),...(detail.roleSources||[]),...(entry?.titleSources||[]),...(entry?.posterSources||[]),...(cast.sources||[]),...(entry?.sources||[]),...(entry?.posterAudit?.source?[{url:entry.posterAudit.source,label:'TVmaze: постер'}]:[]),...(cast.episodeCasts||[]).flatMap(ep=>[...(ep.sources||[]).map(x=>({...x,label:x.label+' · '+(ep.title||'Выпуск')})),...(ep.source?[{url:ep.source,label:'Состав выпуска: '+(ep.title||'Выпуск')}]:[])])];
  return '<details class="actor-source-work" data-credit-source-key="'+esc(c.key)+'"><summary>'+esc(title+(c.year?' · '+c.year:''))+'</summary>'+(cast.note?'<p class="actor-source-note">'+esc(cast.note)+'</p>':'')+(entry?.posterQualityNote?'<p class="actor-source-note">'+esc(entry.posterQualityNote)+'</p>':'')+'<ul class="actor-source-links">'+actorSourceLinks(links)+'</ul></details>';
 }).join('');
 return '<section class="panel actor-page-source-panel"><details class="actor-page-sources"><summary>Источники</summary><div class="actor-source-body">'+(a.coverageNote?'<p class="actor-source-note">'+esc(a.coverageNote)+'</p>':'')+'<h3>Профиль и биография</h3><ul class="actor-source-links actor-profile-source-links">'+actorSourceLinks(profile)+'</ul><h3>Источники работ</h3><div class="actor-source-work-list">'+works+'</div></div></details></section>';
}
function actorGradientStyle(a){
 const c=a.gradient;if(!Array.isArray(c)||c.length!==3||!c.every(v=>Number.isInteger(v)&&v>=0&&v<=255))return '';
 return ' style="--actor-person-color:'+c.join(',')+'"';
}
function renderActor(a){
 if(actorViewId!==a.id){actorViewId=a.id;actorFilter='all';actorSort='significance'}
 const ctx=actorContext(a);
 const back=ctx?'<button class="back" data-film="'+esc(ctx.film.id)+'">← &nbsp; '+esc(ctx.film.title)+'</button>':'<button class="back" data-view="catalog">← &nbsp; Каталог</button>';
 const inLibrary=a.credits.filter(c=>actorCreditInCatalog(c,catalog)).length,movies=a.credits.filter(c=>c.kind==='movie').length,series=a.credits.length-movies;
 main.innerHTML='<div class="detail-top">'+back+'<span class="meta">Актёры / '+esc(a.name)+'</span></div><section class="panel actor-hero"'+actorGradientStyle(a)+'>'+actorPortraits(a)+'<div class="actor-summary"><div class="eyebrow">'+esc([a.job,a.country].filter(Boolean).join(' · '))+'</div><div class="actor-title-row"><h1>'+esc(a.name)+'</h1>'+actorFavoriteButton(a)+'</div><p class="original">'+esc([a.original,a.korean].filter(Boolean).join(' · '))+'</p><div class="fact-row"><span class="fact">Род. '+esc(a.birthday?actorDate(a.birthday):'Не подтверждено')+'</span>'+(ctx?.role?'<span class="fact">Роль в «'+esc(ctx.film.id==='61812'?'Скандале Евы':ctx.film.title)+'»: '+esc(ctx.role)+'</span>':'')+'</div><div class="actor-stats"><div><strong>'+esc(a.credits.length)+'</strong><span>Работ найдено</span></div><div><strong>'+esc(series)+' / '+esc(movies)+'</strong><span>Сериалы / фильмы</span></div><div><strong class="green">'+esc(inLibrary)+'</strong><span>В нашей коллекции</span></div></div></div></section>'+actorBiographyMarkup(a)+'<section class="actor-filmography"><div class="section-head"><div><div class="eyebrow">РАБОТЫ АКТЁРА</div><h2>Фильмография</h2><p id="actor-work-count"></p></div><label class="actor-sort-label">Сортировка <select id="actor-sort">'+[['significance','Роль и рейтинг'],['rating','По рейтингу'],['newest','Сначала новые']].map(([value,label])=>'<option value="'+value+'" '+(actorSort===value?'selected':'')+'>'+label+'</option>').join('')+'</select></label></div><div class="filters actor-filters" role="group" aria-label="Работы актёра">'+[['all','Все'],['series','Сериалы'],['movie','Фильмы'],['library','В коллекции ('+inLibrary+')']].map(([value,label])=>'<button type="button" class="filter '+(actorFilter===value?'active':'')+'" data-actor-filter="'+value+'" aria-pressed="'+(actorFilter===value)+'">'+label+'</button>').join('')+'</div><p class="hint actor-explanation">Рейтинги из TVmaze, если они опубликованы. Подписи описывают роль именно этого актёра: участие в основном составе не всегда означает главную роль. В кино роль часто не уточнена в источнике. Зелёная кнопка открывает карточку; плюсик создаёт пожелание'+(!shared?' после подключения Google Диска':'')+'.</p><div class="grid actor-credit-grid" id="actor-credits"></div></section>'+actorPageSources(a);
 renderActorCredits(a);
}
async function requestActorCredit(key,button){
 const a=actorById(route().id),c=a?.credits.find(x=>x.key===key);if(!c||busy)return;
 const existing=actorCreditInCatalog(c,catalog);if(existing){navigate('film/'+existing.id);return}
 if(pendingActorWish(state.wishes,key)){refreshActorActions();toast('Эта работа уже в пожеланиях');return}
 if(!shared||!me||driveNeedsAuth){openDriveDialog();return}
 const text=actorWishText(c,a.name);if(!text){toast('Не удалось определить точную работу');return}
 button.disabled=true;
 const ok=await remoteAction({type:'wish',text},()=>{if(route().view==='actor')refreshActorActions();toast(pendingActorWish(state.wishes,key)?'Добавлено в пожелания':'Не удалось сохранить пожелание')});
 if(!ok&&button.isConnected)button.disabled=false;
 if(ok&&button.isConnected)button.disabled=false;
}
function showParticipantsMarkup(f){
 if(f.type!=='Шоу'||!f.participantGroups?.length)return '';
 return '<section class="panel participant-panel" id="show-participant-list" tabindex="-1"><h2>Участники</h2><p class="hint">Подтверждённые участники, сгруппированные по сезонам; ведущие и судьи не смешиваются с участниками. Без спойлеров о результатах.</p><div class="participant-groups">'+f.participantGroups.map(g=>'<details class="participant-group" '+(f.participantGroups.length===1&&g.names.length<=15?'open':'')+'><summary><strong>'+esc(g.label)+'</strong><span>'+esc(g.names.length)+'</span></summary><ul class="participant-names">'+g.names.map(n=>'<li>'+esc(n)+'</li>').join('')+'</ul><div class="source-links">'+g.sources.map((link,i)=>external(link,'Источник '+(i+1))).join('')+'</div></details>').join('')+'</div></section>';
}
function seriesPartsMarkup(f){
  const info=seriesParts[f.id];if(!info)return '';
  return '<section class="panel series-parts" aria-label="Части сериала"><h2>Части сериала</h2><ul class="series-parts-list">'+info.parts.map(p=>'<li><strong>Часть '+esc(p.number)+' — '+esc(partEpisodeLabel(p.episodes))+' ('+esc(p.year)+')</strong><time datetime="'+esc(p.released)+'">'+esc(p.released.split('-').reverse().join('.'))+'</time></li>').join('')+'</ul><div class="source-links">'+external(info.source,'Netflix: даты выхода')+external(info.episodesSource,'Netflix: количество серий')+'</div></section>';
}
function detailPosterMarkup(f){
 const image=posterImg(f,'','class="detail-poster"');
 return image?'<button type="button" class="detail-poster-trigger" data-detail-poster="'+esc(f.id)+'" aria-label="'+esc('Увеличить постер: '+f.title)+'" aria-haspopup="dialog">'+image+photoZoomMarkup+'</button>':'';
}
function detailPosterStill(f){
 const preview=imageUrl(f.poster),original=imageUrl(f.imageSources?.poster)||preview;
 if(!original)return null;
 // Only explicitly stored, verified image URLs; do not infer a new CDN path
 // or claim a larger original if none is recorded. Keep the current poster
 // as a local fallback when the external source fails to load.
 let provider='Источник указан в карточке';
 try{
  const host=new URL(original).hostname;
  provider=host==='static.tvmaze.com'?'TVmaze':host==='image.tmdb.org'?'TMDB':host==='img.its-new.co.kr'?'NEW':host;
 }catch{}
 return {url:preview||original,full:original,caption:'Постер · '+f.title,sourceLabel:provider,fallback:imageUrl(f.imageSources?.posterFallback),fallbackSourceLabel:'TMDB'};
}
function stillSourcesMarkup(f){
 const primary=f.gallerySource?external(f.gallerySource,'Кадры: '+f.stillsSource):f.stillsSource?'<span class="source-link">Кадры: '+esc(f.stillsSource)+'</span>':'';
 const active=f.stills.some(im=>mediaAlternatives(im.fallbacks,'thumbnail').length)?'<span data-media-primary-source>'+primary+'</span><span class="media-stills-sources" data-media-stills-sources hidden></span>':primary;
 const alternate=f.galleryAlternativeLink;
 return active+(alternate?.url&&alternate?.label?external(alternate.url,alternate.label):'');
}
function renderDetail(f){
  const s=getStatus(state,f.id);
  main.innerHTML=`<div class="detail-top"><button class="back" data-view="catalog">← &nbsp; В фильмотеку</button><span class="meta">Дорамы / ${esc(f.title)}</span></div>
    <section class="hero detail-hero">${backdropImg(f,'class="hero-art" fetchpriority="high"')}<div class="detail-layout">${detailPosterMarkup(f)}<div class="detail-summary"><div class="detail-info"><div class="eyebrow">${esc(f.type)} · ${esc(f.country)}</div><h1>${esc(f.title)}</h1><p class="original">${esc(f.original)}</p><div class="fact-row">${[f.year||'',seriesPartsLabel(f)||(f.type==='Фильм'?'Фильм':f.episodes?partEpisodeLabel(f.episodes):''),f.runtime?'~'+f.runtime+(f.type==='Фильм'?' мин':' мин/серия'):'',...f.genres].filter(Boolean).map(x=>`<span class="fact">${esc(x)}</span>`).join('')}</div><p class="description">${esc(f.description)}</p><div data-favorite-actor-line>${favoriteActorLine(f)}</div></div><div class="personal-actions" role="group" aria-label="Мои статус и оценка"><label class="sr" for="my-status">Мой статус просмотра</label><select id="my-status" class="status-select" data-status-for="${f.id}">${statusOptions(s)}</select>${ratingMarkup(f.id)}</div><div class="status-wrap">${quickWatch(f)}</div></div></div></section>
    ${seriesPartsMarkup(f)}
    ${showParticipantsMarkup(f)}
    <div class="detail-bottom"><div><section class="panel"><h2>Кадры</h2><div class="shots">${f.stills.length?f.stills.map((im,i)=>`<button class="shot" data-shot="${i}" data-id="${f.id}" aria-label="${esc(im.caption)}">${thumbnailImg(im)}</button>`).join(''):'<p class="hint">Подтверждённых кадров пока нет.</p>'}</div><div class="source-links">${external(f.source,f.sourceLabel|| (f.stillsSource?'Карточка и постер: TVmaze':'Карточка и фотографии: TVmaze'))+stillSourcesMarkup(f)}</div></section><section class="panel comments" id="comments"><h2>Обсуждение</h2><div id="comments-list"></div><form class="comment-form" id="comment-form" data-id="${f.id}"><label class="sr" for="comment-text">Комментарий</label><textarea class="field" id="comment-text" required maxlength="1500" placeholder="Что думаешь об этой дораме?"></textarea><div class="form-actions"><label class="check"><input type="checkbox" id="comment-spoiler"> Есть спойлер</label><button class="primary" type="submit">Отправить</button></div></form></section></div><aside><section class="panel"><h2>Наш круг</h2><div class="watch-list" id="watch-list"></div><p class="hint">У каждого своя отметка и оценка.</p></section><section class="panel comments"><h2>Где смотреть</h2><div class="watch-options">${watchOptions(f)}</div><p class="hint">Доступность и озвучка могут измениться; подписка и регион проверяются на площадке. Сайт не хранит видео.</p>${external(f.source,'Информация о фильме или сериале')}</section></aside></div>`;
  renderComments(f.id);renderWatchers(f.id);
}
function renderWatchers(id){const el=$('#watch-list');if(el)el.innerHTML=Object.keys(profiles).map(p=>{const s=getStatus(state,id,p),rating=getRating(state,id,p);return `<div class="watch-row">${avatar(p)}<div class="watch-person"><span class="watch-name">${esc(profiles[p].name)}${p===state.profile?' (вы)':''}</span><span class="state-text ${s}">${esc(labels[s])}</span></div>${rating?`<span class="watch-rating" aria-label="Оценка ${rating} из 10">★ ${rating}/10</span>`:''}</div>`}).join('')}
function renderComments(id){
  const el=$('#comments-list');if(!el)return;
  const comments=state.comments.filter(c=>c.film===id);
  el.innerHTML=comments.length?comments.map(c=>`<article class="comment" data-comment-id="${esc(c.id)}" tabindex="-1">${avatar(c.user)}<div class="comment-content"><div class="comment-head"><strong>${esc(profiles[c.user].name)}</strong><span class="date">${esc(formatCommentTime(c.time))}</span>${c.user===state.profile?'<button class="text-btn delete" data-delete-comment="'+esc(c.id)+'">Удалить</button>':''}</div>${c.spoiler?'<details><summary class="hint">⚠ Спойлер — показать</summary><p>'+esc(c.text)+'</p></details>':'<p>'+esc(c.text)+'</p>'}</div></article>`).join(''):'<p class="hint">Пока тихо. Напишите первое впечатление!</p>';
}
const categoryCount=status=>state.wishes.filter(w=>w.state===status&&wishCategoryOf(w)===wishCategory).length;
const categoryPending=()=>categoryCount('pending');
function updateWishCounts(){
 const pending=$('[data-wish-filter="pending"]'),done=$('[data-wish-filter="done"]'),copy=$('[data-copy-wishes]');
 const count=categoryPending();
 if(pending)pending.textContent='Ожидают ('+count+')';
 if(done)done.textContent='Готово ('+categoryCount('done')+')';
 if(copy)copy.disabled=!count;
}
const categoryDrafts={film:'',feedback:''};
const richFeedback=()=>!!(driveMode&&!driveNeedsAuth&&me&&drive.connected);
const feedbackDrafts=new Map();
const getFeedbackDraft=id=>{if(!feedbackDrafts.has(id))feedbackDrafts.set(id,{text:'',subject:'',files:[],processing:false});return feedbackDrafts.get(id)};
const feedbackStatusLabel={new:'Новое',in_progress:'В работе',needs_info:'Нужно уточнение',done:'Выполнено',declined:'Не выполняется'};
function feedbackDraftMarkup(id){
 const draft=getFeedbackDraft(id);
 return `<div class="feedback-draft" data-feedback-draft="${esc(id)}"><label class="feedback-attach"><span>＋ Прикрепить скриншоты</span><input type="file" accept="image/png,image/jpeg,image/webp" multiple data-feedback-select="${esc(id)}" aria-label="Прикрепить скриншоты"></label><small class="hint">До трёх PNG, JPG, WebP. Большие изображения уменьшаются до 1 МБ с предпросмотром.</small><div class="feedback-file-list" data-feedback-files="${esc(id)}">${feedbackFilesMarkup(draft,id)}</div></div>`;
}
function feedbackFilesMarkup(draft,id){
 return (draft.processing?'<p class="hint" role="status">Подготавливаю изображения…</p>':'')+draft.files.map((file,i)=>`<div class="feedback-file"><button type="button" class="text-btn" data-feedback-preview="${i}" data-feedback-draft-id="${esc(id)}">▧ ${esc(file.blob.name)} · ${Math.ceil(file.blob.size/1024)} КБ</button>${file.changed?'<small class="hint">Уменьшено · проверьте читаемость</small>':''}<button type="button" class="text-btn delete" data-feedback-remove="${i}" data-feedback-draft-id="${esc(id)}" aria-label="Удалить вложение">×</button></div>`).join('');
}
function updateFeedbackDraftFiles(id){
 const el=Array.from(main.querySelectorAll('[data-feedback-files]')).find(e=>e.dataset.feedbackFiles===id);
 if(el)el.innerHTML=feedbackFilesMarkup(getFeedbackDraft(id),id);
}
async function prepareFeedbackImage(file){
 if(!file||file.size>12*1024*1024||!['image/png','image/jpeg','image/webp'].includes(file.type)||!attachmentName(file.name))throw Error('Выберите PNG, JPG или WebP до 12 МБ.');
 const original=new Uint8Array(await file.arrayBuffer());if(!imageSignature(original,file.type))throw Error('Не удалось распознать изображение.');
 if(file.size<=MAX_ATTACHMENT_BYTES)return {blob:file,changed:false};
 const bmp=await createImageBitmap(file);
 try{
  if(!bmp.width||!bmp.height||bmp.width*bmp.height>50000000)throw Error('Слишком большое изображение.');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  // Preserve the longest dimension up to 2560px first (legible UI), then
  // reduce quality/size only as necessary to stay within the private store limit.
  const longest=Math.max(bmp.width,bmp.height);
  for(const max of [2560,2048,1600,1280]){
   const scale=Math.min(1,max/longest);canvas.width=Math.max(1,Math.round(bmp.width*scale));canvas.height=Math.max(1,Math.round(bmp.height*scale));ctx.drawImage(bmp,0,0,canvas.width,canvas.height);
   for(const q of [.9,.8,.68]){
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',q));
    if(blob&&blob.type==='image/webp'&&blob.size<=MAX_ATTACHMENT_BYTES)return {blob:new File([blob],file.name.replace(/\.[^.]*$/,'').slice(0,100)+'.webp',{type:blob.type}),changed:true};
   }
  }
  throw Error('Не удалось уменьшить изображение до 1 МБ. Обрежьте ненужную часть скриншота и попробуйте снова.');
 }finally{bmp.close()}
}
async function selectFeedbackFiles(input){
 if(!richFeedback()||busy)return;
 const id=input.dataset.feedbackSelect,draft=getFeedbackDraft(id),files=Array.from(input.files||[]);
 input.value='';if(!files.length)return;
 if(draft.processing)return;
 if(draft.files.length+files.length>MAX_ATTACHMENTS){toast('Можно прикрепить не более трёх изображений.');return}
 draft.processing=true;updateFeedbackDraftFiles(id);
 try{
  for(const file of files){const prepared=await prepareFeedbackImage(file);if(feedbackDrafts.get(id)!==draft||!richFeedback())return;draft.files.push(prepared)}
 }catch(e){toast(e.message||'Не удалось подготовить изображение.')}
 finally{draft.processing=false;if(feedbackDrafts.get(id)===draft)updateFeedbackDraftFiles(id)}
}
let feedbackImageURL=null,feedbackImageVersion=0;
function closeFeedbackImage(){
 feedbackImageVersion++;
 if(feedbackImageURL){URL.revokeObjectURL(feedbackImageURL);feedbackImageURL=null}
 if(modal.open&&$('#feedback-image-view'))modal.close();
}
modal.addEventListener('close',()=>{if($('#feedback-image-view')&&!modal.open)closeFeedbackImage()});
function clearFeedbackDrafts(){feedbackDrafts.clear();closeFeedbackImage()}
function showFeedbackBlob(blob,version){
 if(version!==feedbackImageVersion||!modal.open||!$('#feedback-image-view')||!richFeedback())return;
 feedbackImageURL=URL.createObjectURL(blob);
 const view=$('#feedback-image-view');view.innerHTML=`<img alt="Скриншот" src="${feedbackImageURL}"><p class="hint">Изображение доступно только участникам общей таблицы.</p>`;
}
function beginFeedbackImage(name,trigger){
 closeFeedbackImage();const version=++feedbackImageVersion;
 openModal(name,'<div id="feedback-image-view"><p role="status" class="hint">Загрузка изображения…</p></div>',trigger);return version;
}
async function openFeedbackAttachment(ticket,id,trigger){
 if(!richFeedback()){toast('Подключите Google Диск для просмотра вложений.');return}
 const wish=state.wishes.find(w=>w.id===ticket&&w.category==='feedback'),ref=feedbackAttachmentRefs(wish).find(a=>a.id===id);if(!ref)return;
 const version=beginFeedbackImage(ref.name,trigger);
 try{showFeedbackBlob(await drive.readFeedbackImage(ref),version)}
 catch(e){if(version===feedbackImageVersion&&$('#feedback-image-view')){$('#feedback-image-view').textContent=e.message;driveAuthExpired(e)}}
}
function feedbackAttachmentsMarkup(w,attachments=[]){
 if(!attachments.length)return '';
 return '<div class="feedback-attachments">'+attachments.map(a=>`<button type="button" class="secondary feedback-file-button" data-feedback-open="${esc(a.id)}" data-feedback-ticket="${esc(w.id)}" ${richFeedback()?'':'disabled'}>▧ ${esc(a.name)} <small>${Math.ceil(a.size/1024)} КБ</small></button>`).join('')+'</div>';
}
async function submitFeedback(form,id){
 if(!richFeedback()||busy)return;
 const draft=getFeedbackDraft(id);if(draft.processing){toast('Дождитесь подготовки изображений.');return}
 const text=form.querySelector('textarea').value.trim(),subject=form.querySelector('[data-feedback-subject]')?.value.trim()||'';
 draft.text=text;draft.subject=subject;
 if(!text&&!draft.files.length){toast('Напишите сообщение или прикрепите скриншот.');return}
 busy=true;revision++;form.querySelectorAll('button,input,textarea').forEach(el=>el.disabled=true);
 const connection=drive.connection;
 try{
  const attachments=[];
  for(const file of draft.files){
   if(!file.ref)file.ref=await drive.uploadFeedbackImage(file.blob);
   if(connection!==drive.connection)throw Error('Подключение изменилось.');attachments.push(file.ref);
  }
  const action=id==='new'?{type:'feedback',subject,text,attachments}:{type:'feedback-reply',id,text,attachments};
  const data=await request('action',action);applyShared(data);feedbackDrafts.delete(id);categoryDrafts.feedback='';wishFilter='pending';updateHeader();
  if(route().view==='wishlist'&&wishCategory==='feedback')renderWishlist();
  toast(id==='new'?'Обращение отправлено Пупсику':'Ответ отправлен Пупсику');
 }catch(e){driveAuthExpired(e);toast(e.message||'Не удалось отправить сообщение. Попробуйте ещё раз.')}
 finally{busy=false;form.querySelectorAll('button,input,textarea').forEach(el=>el.disabled=false)}
}
function feedbackMessages(w){
 const read=new Set(state.notificationReads||[]);
 const messages=(w.messages||[]).map(m=>`<section class="feedback-message ${m.author==='assistant'?'assistant':''}" data-feedback-message="${esc(m.id)}" tabindex="-1"><div class="comment-head">${m.author==='assistant'?'':avatar(m.user)}<strong>${m.author==='assistant'?'Пупсик':esc(profiles[m.user]?.name||'Участник')}</strong><span class="date">${esc(formatDate(m.time))}</span>${m.status?'<small class="hint">'+esc(feedbackStatusLabel[m.status]||'')+'</small>':''}</div>${m.text?'<p>'+esc(m.text)+'</p>':''}${feedbackAttachmentsMarkup(w,m.attachments)}${m.link?external(m.link,'Посмотреть результат','wish-source'):''}${richFeedback()&&w.user===state.profile&&m.author==='assistant'&&!read.has(m.id)?`<button type="button" class="text-btn feedback-unread" data-feedback-read="${esc(m.id)}">● Отметить прочитанным</button>`:''}</section>`).join('');
 const draft=richFeedback()&&w.user===state.profile?getFeedbackDraft(w.id):null;
 const reply=draft?`<form class="feedback-reply-form" data-feedback-reply="${esc(w.id)}"><label class="hint" for="feedback-reply-${esc(w.id)}">${w.state==='done'?'Продолжить обсуждение (обращение снова откроется)':'Написать Пупсику'}</label><textarea class="field" id="feedback-reply-${esc(w.id)}" maxlength="2000" rows="2" placeholder="Ответ или уточнение…">${esc(draft.text)}</textarea>${feedbackDraftMarkup(w.id)}<div class="form-actions"><button type="submit" class="primary">Ответить</button></div></form>`:'';
 return feedbackAttachmentsMarkup(w,w.attachments)+(messages?'<div class="feedback-thread" aria-label="Переписка">'+messages+'</div>':'')+reply;
}

function renderWishlist(){
  const count=categoryPending(),feedback=wishCategory==='feedback',rich=feedback&&richFeedback(),draft=rich?getFeedbackDraft('new'):null;
  main.innerHTML=`<div class="demo-banner">${shared?'<span><strong>Закрытый круг</strong> · Общие пожелания</span><button class="text-btn" data-refresh>Обновить</button>':'<span><strong>Локальный режим</strong> · Пожелания сохраняются в этом браузере</span><button class="text-btn" data-info>Подробнее</button>'}</div><div class="wish-header"><div><div class="eyebrow">ИДЕИ НА БУДУЩЕЕ</div><h1>Пожелания</h1><p>${feedback?'Расскажите о проблеме, неточности в карточке или предложите улучшение.':'Кидайте названия или ссылки — позже соберём из них красивые карточки.'}</p></div><button class="secondary" data-copy-wishes ${count?'':'disabled'}>⧉ &nbsp; Скопировать для Пупсика</button></div>
  <div class="filters wish-tabs" role="group" aria-label="Раздел пожеланий"><button type="button" class="filter ${!feedback?'active':''}" data-wish-category="film" aria-pressed="${!feedback}">Фильмы и сериалы</button><button type="button" class="filter ${feedback?'active':''}" data-wish-category="feedback" aria-pressed="${feedback}">Обратная связь</button></div>
  <div class="wish-layout"><section class="panel"><h2>${feedback?'Оставить обратную связь':'Предложить фильм или дораму'}</h2><form id="wish-form" class="comment-form">${rich?'<label for="feedback-subject" class="hint">Тема (необязательно)</label><input id="feedback-subject" class="field" maxlength="120" data-feedback-subject value="'+esc(draft.subject)+'" placeholder="Коротко о замечании">':''}<label class="sr" for="wish-text">Название, ссылка или произвольный текст</label><textarea class="field" id="wish-text" ${rich?'':'required'} maxlength="2000" rows="4" placeholder="${feedback?'Например: не открывается трейлер, ошибка в описании, идея для сайта…':'Например: Алхимия душ, Деловое предложение, ссылка на интересную дораму…'}">${rich?esc(draft.text):''}</textarea>${rich?feedbackDraftMarkup('new'):''}<div class="form-actions"><span class="hint">${feedback?(rich?'Текст и скриншоты остаются в приватной общей таблице.':'Можно описать всё своими словами. Вложения доступны после подключения Google Диска.'):'Можно написать сразу несколько названий.'}</span><button type="submit" class="primary">＋ Добавить</button></div></form><hr style="border:0;border-top:1px solid var(--line);margin:24px 0"><div class="filters"><button class="filter ${wishFilter==='pending'?'active':''}" data-wish-filter="pending" aria-pressed="${wishFilter==='pending'}">Ожидают (${count})</button><button class="filter wish-filter-done ${wishFilter==='done'?'active':''}" data-wish-filter="done" aria-pressed="${wishFilter==='done'}">Готово (${categoryCount('done')})</button></div><div class="wish-list" id="wish-list"></div></section><aside class="panel"><h2>Как это работает</h2><p class="hint"><strong>1.</strong> Каждый добавляет идеи свободным текстом.<br><br><strong>2.</strong> ${feedback?'Пупсик ответит прямо в обращении. Можно продолжить переписку и отправить скриншоты.':'Пупсик изучает список и создаёт карточки с описаниями, постерами и ссылками.'}<br><br><strong>3.</strong> Если нужен ответ, Пупсик задаст вопрос прямо в пожелании. Ответьте здесь, чтобы продолжить.<br><br><strong>4.</strong> Готовые пожелания уходят в обработанные.</p><p class="hint">${shared?'Запросы сохраняются в общей очереди.':'Подключите Google Drive для общей очереди. Локальные пожелания можно проверить в этом браузере.'}</p></aside></div>`;
  renderWishes();
}
// A draft is tied to a specific question ID so polling must not attach old text to a new question.
const wishReplyDrafts=new Map(),wishFollowupDrafts=new Map();
function wishPill(w){
  if(w.category==='feedback'&&w.feedbackStatus&&((w.messages||[]).length||!w.clarifications?.length)){const status=w.feedbackStatus;return [status==='done'?'done':status==='declined'?'declined':status==='needs_info'?'clarify':status==='in_progress'?'answered':'pending',feedbackStatusLabel[status]]}
  if(w.state==='done')return ['done','Готово'];
  const q=activeWishQuestion(w);if(!q)return ['pending','В очереди'];
  return q.replies?.length?['answered','Ответ получен']:['clarify','Нужно уточнение'];
}
function wishQuestionMarkup(q){
 return `<section class="wish-question"><div class="wish-message-head"><strong>Пупсик</strong><span class="date">${esc(formatDate(q.time))}</span></div><p>${esc(q.text)}</p>${q.candidate?`<p class="wish-candidate"><strong>Вариант:</strong> ${esc(q.candidate)}</p>`:''}${q.url?external(q.url,'Посмотреть вариант','wish-source'):''}${(q.replies||[]).map(r=>`<div class="wish-reply"><div class="comment-head">${profiles[r.user]?avatar(r.user):''}<strong>${esc(profiles[r.user]?.name||'Участник')}</strong><span class="date">${esc(formatDate(r.time))}</span></div><p>${esc(r.text)}</p></div>`).join('')}</section>`;
}
function wishQuestionForm(w){
 const latest=activeWishQuestion(w);
 return shared&&w.state==='pending'&&latest?`<form class="wish-reply-form" data-wish-id="${esc(w.id)}" data-question-id="${esc(latest.id)}"><label for="reply-${esc(latest.id)}" class="hint">Ответить Пупсику</label><textarea class="field" id="reply-${esc(latest.id)}" required maxlength="2000" rows="2" placeholder="Например: да, это именно он!">${esc(wishReplyDrafts.get(latest.id)||'')}</textarea><div class="form-actions"><button type="submit" class="primary">Ответить</button></div></form>`:'';
}
function hasWishHistory(w){return wishCategoryOf(w)==='film'&&!!(w.pastResults?.length||w.followups?.length)}
function wishThread(w){
 const questions=w.clarifications||[];
 if(!questions.length||hasWishHistory(w))return '';
 return '<div class="wish-thread" aria-label="Уточнения">'+questions.map(wishQuestionMarkup).join('')+wishQuestionForm(w)+'</div>';
}
function wishResult(w,result=w.result,archived=false){
 if(wishCategoryOf(w)!=='film'||!result||(!archived&&w.state!=='done'))return '';
 const group=(ids,label)=>{
  if(!Array.isArray(ids)||!ids.length)return '';
  const films=ids.map(filmById).filter(Boolean);
  return `<div class="wish-result-group"><strong>${label}</strong>${films.map(f=>`<a class="wish-source wish-result-link" href="#film/${esc(f.id)}">${esc(f.title)}${f.year?' ('+esc(f.year)+')':''} →</a>`).join('')}${films.length<ids.length?'<small class="hint">Обновите страницу, чтобы увидеть новые карточки.</small>':''}</div>`;
 };
 const unread=!archived&&shared&&unreadNotifications(state).some(n=>n.kind==='wish-done'&&n.ticket===w.id);
 return `<section class="wish-result ${archived?'wish-result-history':''}" ${archived?'':'data-current-wish-result'} aria-label="${archived?'Предыдущий результат':'Результат пожелания'}" tabindex="-1"><div class="wish-message-head"><strong>${archived?'Пупсик · Предыдущий результат':'Пупсик'}</strong><span class="date">${esc(formatDate(result.time))}</span></div>${group(result.added,'Добавила')}${group(result.existing,'Уже в каталоге')}${unread?`<button type="button" class="text-btn feedback-unread" data-wish-done-read="${esc(w.completion.id)}">● Отметить прочитанным</button>`:''}</section>`;
}
function wishFollowupThread(w){
 if(!hasWishHistory(w))return '';
 const questionOrder=new Map((w.questionOrder||[]).map(q=>[q.id,q.order]));
 const history=[...(w.clarifications||[]).map(question=>({order:questionOrder.get(question.id)??0,question})),...(w.pastResults||[]).map(result=>({order:result.order,result})),...(w.followups||[]).map(message=>({order:message.order,message}))].sort((a,b)=>a.order-b.order);
 const items=history.map(item=>item.question?wishQuestionMarkup(item.question):item.result?wishResult(w,item.result,true):`<section class="wish-followup-message" data-wish-followup-id="${esc(item.message.id)}"><div class="comment-head">${profiles[item.message.user]?avatar(item.message.user):''}<strong>${esc(profiles[item.message.user]?.name||'Участник')}</strong><span class="date">${esc(formatDate(item.message.time))}</span></div><p>${esc(item.message.text)}</p></section>`).join('');
 return items?'<div class="wish-followup-thread" aria-label="История пожелания">'+items+wishQuestionForm(w)+'</div>':'';
}
function wishFollowupForm(w){
 if(wishCategoryOf(w)!=='film'||!richFeedback()||!(w.user===state.profile||me?.admin))return '';
 return `<form class="wish-followup-form" data-wish-followup="${esc(w.id)}"><label for="followup-${esc(w.id)}" class="hint">${w.state==='done'?'Продолжить пожелание (оно снова откроется)':'Дополнить пожелание'}</label><textarea class="field" id="followup-${esc(w.id)}" maxlength="2000" rows="2" required placeholder="Например: ещё одна серия или уточнение…">${esc(wishFollowupDrafts.get(w.id)||'')}</textarea><div class="form-actions"><button type="submit" class="primary">Отправить дополнение</button></div></form>`;
}
function renderWishes(){
  const el=$('#wish-list');if(!el)return;
  updateWishCounts();
  const focusedResult=document.activeElement?.closest?.('.wish-result')?.closest('.wish-item')?.dataset.wishId;
  const list=state.wishes.filter(w=>w.state===wishFilter&&wishCategoryOf(w)===wishCategory);
  const activeReply=document.activeElement?.closest?.('.wish-reply-form,.feedback-reply-form,.wish-followup-form'),focused=activeReply?.dataset.questionId,focusFeedback=activeReply?.dataset.feedbackReply,focusFollowup=activeReply?.dataset.wishFollowup;
  const selection=(focused||focusFeedback||focusFollowup)&&document.activeElement?.matches('textarea')?[document.activeElement.selectionStart,document.activeElement.selectionEnd]:null;
  // This render can be triggered by remote polling; retain focus and the cursor.
  el.innerHTML=list.length?list.map(w=>`<article class="wish-item" data-wish-id="${esc(w.id)}"><div class="comment-head">${avatar(w.user)}<strong>${esc(profiles[w.user].name)}</strong><span class="date">${esc(formatDate(w.time))}</span><span class="pill ${wishPill(w)[0]}">${wishPill(w)[1]}</span></div> ${w.subject?'<h3 class="feedback-subject">'+esc(w.subject)+'</h3>':''}<p>${esc(w.text)}</p>${wishThread(w)}${wishCategoryOf(w)==='feedback'?feedbackMessages(w):''}${wishFollowupThread(w)}${wishResult(w)}${wishFollowupForm(w)}<div class="wish-actions">${isAdmin()&&!(richFeedback()&&w.category==='feedback')?'<button class="smallbtn" data-toggle-wish="'+esc(w.id)+'">'+(w.state==='pending'?'Отметить готовым':'Вернуть в очередь')+'</button>':''}${w.user===state.profile?'<button class="text-btn delete" data-delete-wish="'+esc(w.id)+'">Удалить</button>':''}</div></article>`).join(''):`<div class="empty"><h3>${wishFilter==='pending'?'Очередь пуста':'Пока нет обработанных'}</h3><p>${wishFilter==='pending'?(wishCategory==='feedback'?'Оставьте замечание или идею выше.':'Добавьте название или ссылку выше.'):'Завершённые пожелания появятся здесь.'}</p></div>`;
  if(focusedResult){const item=Array.from(el.querySelectorAll('.wish-item')).find(w=>w.dataset.wishId===focusedResult);item?.querySelector('[data-current-wish-result]')?.focus({preventScroll:true})}
  if(focused||focusFeedback||focusFollowup){const field=document.getElementById(focused?'reply-'+focused:focusFeedback?'feedback-reply-'+focusFeedback:'followup-'+focusFollowup);if(field){field.focus({preventScroll:true});if(selection)field.setSelectionRange(...selection)}}
}
function openModal(title,content,trigger=document.activeElement){pauseCarousel();lastFocus=trigger;$('#modal-body').innerHTML=`<h2 id="modal-title">${esc(title)}</h2>${content}`;modal.showModal()}
function dismissModal(){modal.close();lastFocus?.focus?.()}
function info(){openModal('Локальный режим',`<p>Пока Google Диск не подключён, вы гость. Ваши локальные отметки, прежние демо-комментарии и пожелания остаются только в этом браузере.</p><p>Для общей фильмотеки подключите свой Google-аккаунт и выберите приватную таблицу. Локальные данные не объединяются с общими автоматически.</p><button class="secondary" data-close>Понятно</button>`)}
function confirmDelete(collection,id,trigger){openModal('Удалить запись?',`<p>Удалится только эта ваша запись. Остальные комментарии и пожелания не изменятся.</p><div class="form-actions"><button class="secondary" data-close>Отмена</button><button class="primary" data-confirm-delete="${collection}" data-id="${esc(id)}">Удалить</button></div>`,trigger)}
function refreshWishes(keepText=''){if(wishCategory==='feedback'&&richFeedback())getFeedbackDraft('new').text=keepText;renderWishlist();$('#wish-text').value=keepText}
function copyWishes(){const t=pendingText(state,wishCategory);if(!t)return;openModal('Список для Пупсика',`<p>Скопируйте этот текст и пришлите в чат. ${wishCategory==='feedback'?'Я ознакомлюсь с замечаниями и идеями.':'Я найду информацию и добавлю карточки в каталог.'}</p><textarea class="field" id="wish-export" readonly rows="8">${esc(t)}</textarea><div class="form-actions" style="margin-top:12px"><button class="secondary" data-download-wishes>Скачать .txt</button><button class="primary" data-copy-text>Копировать</button></div>`)}
function resetFilters(){filters={query:'',status:'all',genre:'all',sort:'default'};renderCatalog()}
function prepareDrive(){
  if(!drive.configured||driveReady||driveLoading)return;
  driveLoading=true;drive.prepare().then(()=>{driveReady=true;if(modal.open&&$('[data-drive-connect]'))refreshDriveDialogButton()}).catch(()=>{if(modal.open&&$('[data-drive-connect]'))refreshDriveDialogButton(true)}).finally(()=>{driveLoading=false})
}
function refreshDriveDialogButton(failed=false){
  const b=$('[data-drive-connect]');if(!b)return;b.disabled=!driveReady;
  b.textContent=driveReady?'Подключить Google':failed?'Не удалось загрузить Google':'Загрузка Google…';
}
function openDriveDialog(){
  if(busy)return;
  if(!drive.configured){openModal('Общая фильмотека через Google Drive','<p>Общий режим для двух человек подготовлен, но пока не подключён к отдельному Google-проекту. Демо продолжит работать в этом браузере.</p><p>Данные «Тихого дня» не используются.</p><button class="secondary" data-close>Понятно</button>');return}
  openModal('Общая фильмотека',`<p>Подключите свой Google-аккаунт и выберите общую таблицу на Google Диске. Её видят только приглашённые участники.</p><div id="drive-connect-options"><div class="form-actions"><label class="check"><input id="drive-choose" type="checkbox"> Выбрать другой аккаунт</label><label class="check"><input id="drive-pick" type="checkbox"> Выбрать другую таблицу</label></div><label class="check"><input id="drive-remember-tab" type="checkbox" checked> Сохранить вход при обновлении этой вкладки (до часа, только на доверенном устройстве)</label><div class="form-actions"><button class="secondary" data-close>Отмена</button><button class="primary" data-drive-connect>Подключить Google</button></div></div><div id="drive-join-step"></div><p id="drive-error" class="hint" role="alert"></p>`);
  prepareDrive();refreshDriveDialogButton();
}
function requestDriveName(){
  if(!$('[data-drive-connect]'))return Promise.resolve(null);
  const options=$('#drive-connect-options'),step=$('#drive-join-step');
  options.hidden=true;
  step.innerHTML='<form id="drive-join-form"><p>Вы впервые подключаетесь к этой фильмотеке.</p><label for="drive-name">Как вас называть</label><input id="drive-name" class="login-input" maxlength="40" required autocomplete="nickname"><div class="form-actions"><button type="button" class="secondary" data-close>Отмена</button><button type="submit" class="primary">Войти</button></div><p class="hint" id="drive-name-error" role="alert"></p></form>';
  return new Promise(resolve=>{
    const form=$('#drive-join-form'),input=$('#drive-name');
    function finish(value){modal.removeEventListener('close',cancel);form.removeEventListener('submit',submit);resolve(value)}
    function cancel(){if(!modal.open)finish(null)}
    function submit(e){
      e.preventDefault();const name=input.value.trim();
      if(!name||name.length>40){$('#drive-name-error').textContent='Введите имя (до 40 символов).';return}
      form.querySelectorAll('input,button').forEach(el=>el.disabled=true);
      finish(name)
    }
    modal.addEventListener('close',cancel);form.addEventListener('submit',submit);if(!modal.open)modal.showModal();input.focus()
  })
}
function acceptDrive(){
  if(!driveReady||driveLoading||busy)return;
  const chooseAccount=$('#drive-choose').checked,forcePicker=$('#drive-pick').checked,rememberTab=$('#drive-remember-tab').checked;
  const submit=$('[data-drive-connect]');submit.disabled=true;busy=true;revision++;drivePoller.stop();stopPresence();clearReleaseHistory();
  // Native modal dialogs occupy the browser top layer. Google Picker is an
  // independently inserted iframe, so no CSS z-index can put it above ours.
  // Leave our dialog (and preserve its contents) before OAuth/Picker; reopen
  // it only for the first-time nickname or a recoverable connection error.
  const background=[...document.querySelectorAll('body > header, body > main, body > footer')].map(el=>[el,el.inert]);
  modal.close();for(const [el] of background)el.inert=true;
  let nameRequested=false;
  drive.connect({requestName:()=>{nameRequested=true;return requestDriveName()},chooseAccount,forcePicker,rememberTab}).then(data=>{
    driveMode=true;driveNeedsAuth=false;applyShared(data);
    if(modal.open)modal.close();$('#demo-info').hidden=true;$('#footer-version').textContent='Версия 0.5.59 · Общий режим Google';render();drivePoller.start();toast('Общая фильмотека подключена');
  }).catch(error=>{
    if($('#drive-error')&&!(nameRequested&&error.code==='CANCELED'&&!modal.open)){
      $('#drive-connect-options').hidden=false;$('#drive-join-step').innerHTML='';$('#drive-error').textContent=error.code==='CANCELED'?'Выбор таблицы отменён. Попробуйте ещё раз.':error.message;
      if(!modal.open)modal.showModal();
    }
    if(driveMode){driveNeedsAuth=true;refreshViewingLinks();updateHeader();refreshActorFavorites()}
  }).finally(()=>{
    busy=false;submit.disabled=false;for(const [el,wasInert] of background)el.inert=wasInert;
    if(!modal.open)lastFocus?.focus?.();
  })
}
function driveAuthExpired(error){
  if(driveMode&&['AUTH_REQUIRED','PERMISSION','NOT_FOUND'].includes(error?.code)){drive.forgetTabSession();driveNeedsAuth=true;drive.privateLinks=Object.create(null);drive.privateIcons=Object.create(null);drivePoller.stop();clearFeedbackDrafts();updateHeader();if(route().view==='wishlist'&&wishCategory==='feedback')renderWishlist();refreshViewingLinks();refreshActorFavorites();toast(error.message)}
}
function leaveDrive(){
  clearReleaseHistory();clearFeedbackDrafts();wishReplyDrafts.clear();wishFollowupDrafts.clear();categoryDrafts.film='';categoryDrafts.feedback='';
  drivePoller.stop();drive.disconnect();driveMode=false;driveNeedsAuth=false;shared=false;me=null;revision++;
  for(const p of Object.keys(profiles))delete profiles[p];Object.assign(profiles,structuredClone(demoProfiles));
  slideId=null;state=readState(localStorage);$('#demo-info').hidden=false;$('#footer-version').textContent='Прототип 0.5.59';render();toast('Вы вернулись в деморежим');
}
let profileAvatarDraft='',profileImageLoading=false,profileCrop=null,profileDrag=null;
async function loadAvatarImage(file){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024)throw Error('Выберите JPG, PNG или WebP до 8 МБ.');
 const url=URL.createObjectURL(file);
 try{
  const im=new Image();im.src=url;await im.decode();
  if(!im.naturalWidth||!im.naturalHeight||im.naturalWidth*im.naturalHeight>40000000)throw Error('Слишком большое изображение.');
  return im;
 }finally{URL.revokeObjectURL(url)}
}
function drawAvatarCrop(canvas,crop){
 const im=crop.image,w=im.naturalWidth,h=im.naturalHeight,rect=avatarCropRect(w,h,crop.zoom,crop.cx,crop.cy);
 Object.assign(crop,rect);
 const ctx=canvas.getContext('2d');ctx.fillStyle='#20232b';ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.drawImage(im,rect.x,rect.y,rect.size,rect.size,0,0,canvas.width,canvas.height);
}
function encodeAvatarCrop(crop){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=96;drawAvatarCrop(canvas,crop);
 for(const quality of [.85,.7,.55,.4,.25]){
  const value=canvas.toDataURL('image/jpeg',quality);if(validAvatar(value)&&value.length<=11000)return value;
 }
 throw Error('Не удалось уменьшить картинку. Выберите другую.');
}
function updateProfilePreview(form){
 const input=form.querySelector('#profile-name'),name=input.value.trim()||me?.name||'';
 const avatar=form.querySelector('#avatar-preview');avatar.hidden=!!profileCrop;
 avatar.innerHTML=avatarContent({avatar:profileAvatarDraft,letter:Array.from(name)[0]?.toLocaleUpperCase('ru')||'•'});
 form.querySelector('[data-avatar-remove]').hidden=!(profileAvatarDraft||profileCrop);
 form.querySelector('#avatar-crop-editor').hidden=!profileCrop;
 if(profileCrop){form.querySelector('#avatar-zoom').value=String(profileCrop.zoom);drawAvatarCrop(form.querySelector('#avatar-crop'),profileCrop)}
}
function slideProfileCrop(canvas,dx,dy){
 if(!profileCrop||busy)return;const im=profileCrop.image,w=canvas.getBoundingClientRect().width;if(!w)return;
 Object.assign(profileCrop,moveAvatarCrop(im.naturalWidth,im.naturalHeight,profileCrop,dx,dy,w));drawAvatarCrop(canvas,profileCrop)
}
modal.addEventListener('pointerdown',e=>{
 const canvas=e.target;if(canvas.id!=='avatar-crop'||!profileCrop||busy||e.button!==0)return;
 e.preventDefault();canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);profileDrag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.classList.add('dragging')
});
modal.addEventListener('pointermove',e=>{
 const canvas=e.target,drag=profileDrag;if(canvas.id!=='avatar-crop'||!drag||drag.id!==e.pointerId)return;
 slideProfileCrop(canvas,e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])modal.addEventListener(event,e=>{if(e.target.id==='avatar-crop'){profileDrag=null;e.target.classList.remove('dragging')}});
modal.addEventListener('keydown',e=>{
 if(e.target.id!=='avatar-crop')return;
 const moves={ArrowLeft:[-6,0],ArrowRight:[6,0],ArrowUp:[0,-6],ArrowDown:[0,6]};if(!moves[e.key])return;e.preventDefault();slideProfileCrop(e.target,...moves[e.key])
});
function openProfileDialog(trigger){
 if(!shared||!me)return;if(driveNeedsAuth){openDriveDialog();return}
 profileAvatarDraft=profiles[me.id]?.avatar||'';profileImageLoading=false;profileCrop=null;profileDrag=null;
 openModal('Мой профиль',`<form id="rename-form"><label for="profile-name">Как вас называть</label><input id="profile-name" class="login-input" maxlength="40" required value="${esc(me.name)}"><div class="profile-avatar-editor"><span class="avatar" id="avatar-preview"></span><div><label for="avatar-file">Аватар</label><input type="file" id="avatar-file" accept="image/jpeg,image/png,image/webp"><button type="button" class="text-btn" data-avatar-remove>Убрать аватар</button></div></div><div class="avatar-crop-editor" id="avatar-crop-editor" hidden><canvas id="avatar-crop" width="240" height="240" tabindex="0" aria-label="Кадр аватара: перетащите изображение или используйте стрелки"></canvas><p class="hint">Перетащите фото внутри круга, чтобы выбрать центр.</p><div class="avatar-zoom-row"><label for="avatar-zoom">Масштаб</label><input id="avatar-zoom" type="range" min="1" max="3" step="0.02" value="1"><button class="text-btn" type="button" data-avatar-center>По центру</button></div></div><p class="hint">Картинка уменьшится автоматически и будет видна вашему другу. Старые комментарии и отметки сохранятся.</p><div class="form-actions"><button type="button" class="secondary" data-close>Отмена</button><button type="submit" class="primary">Сохранить</button></div><p id="rename-error" role="alert" class="hint"></p></form>`,trigger);
 updateProfilePreview($('#rename-form'))
}
modal.addEventListener('input',e=>{if(e.target.id==='profile-name')updateProfilePreview(e.target.form);if(e.target.id==='avatar-zoom'&&profileCrop&&!busy){profileCrop.zoom=Number(e.target.value);drawAvatarCrop(e.target.form.querySelector('#avatar-crop'),profileCrop)}});
modal.addEventListener('change',async e=>{
 if(e.target.id!=='avatar-file')return;const field=e.target,form=field.form,file=field.files[0];if(!file||profileImageLoading)return;
 profileImageLoading=true;const submit=form.querySelector('button[type="submit"]'),err=form.querySelector('#rename-error'),del=form.querySelector('[data-avatar-remove]');
 submit.disabled=true;field.disabled=true;del.disabled=true;err.textContent='';
 try{const image=await loadAvatarImage(file);if(form===document.querySelector('#rename-form')&&modal.open){profileCrop={image,zoom:1,cx:.5,cy:.5};profileDrag=null;updateProfilePreview(form)}}
 catch(error){if(form.isConnected)err.textContent=error.message}
 finally{if(form===document.querySelector('#rename-form'))profileImageLoading=false;if(form.isConnected){submit.disabled=false;field.disabled=false;del.disabled=false;field.value=''}}
});
modal.addEventListener('submit',async e=>{
 if(e.target.id!=='rename-form')return;e.preventDefault();if(busy||profileImageLoading||!shared||!me)return;
 const name=$('#profile-name').value.trim();if(!name||name.length>40){$('#rename-error').textContent='Введите имя (до 40 символов).';return}
 const currentAvatar=profiles[me.id]?.avatar||'';
 if(profileCrop){try{profileAvatarDraft=encodeAvatarCrop(profileCrop)}catch(error){$('#rename-error').textContent=error.message;return}}
 if(name===me.name&&profileAvatarDraft===currentAvatar){dismissModal();return}
 const form=e.target,button=form.querySelector('button[type="submit"]');button.disabled=true;
 const ok=await remoteAction({type:'profile',name,avatar:profileAvatarDraft},()=>{
  const r=route();if(r.view==='detail'){renderComments(r.id);renderWatchers(r.id)}else if(r.view==='wishlist')renderWishes();else renderGrid(true);
  if(modal.open&&form.isConnected)dismissModal();toast('Профиль сохранён')
 });
 if(!ok&&form.isConnected){button.disabled=false;const err=$('#rename-error');if(err)err.textContent='Не удалось сохранить профиль. Проверьте подключение и повторите.'}
});
function isAdmin(){return shared?!!me?.admin:state.profile==='alex'}
function applyShared(data){shared=true;if(me?.id!==data.user?.id){clearReleaseHistory();clearFeedbackDrafts();closeNotifications();notificationTarget=null;slideId=null;wishReplyDrafts.clear();wishFollowupDrafts.clear();categoryDrafts.film='';categoryDrafts.feedback='';}me=data.user;if(!me)return;for(const p of Object.keys(profiles))delete profiles[p];Object.assign(profiles,data.profiles);state=data.state}
async function remoteAction(action,done){
 if(busy)return false;busy=true;revision++;
 try{const data=await request('action',action);applyShared(data);updateHeader();done?.();return true}catch(e){driveAuthExpired(e);toast(e.message);return false}finally{busy=false}
}
function renderLogin(){
 stopPresence();clearReleaseHistory();closeNotifications();notificationTarget=null;wishReplyDrafts.clear();wishFollowupDrafts.clear();categoryDrafts.film='';categoryDrafts.feedback='';stopCarousel();
 document.querySelectorAll('nav,.profile').forEach(el=>el.hidden=true);
 main.innerHTML='<section class="panel login-panel"><div class="eyebrow">ЗАКРЫТЫЙ КРУГ</div><h1>Смотрим вместе</h1><p class="hint">Войдите в свой аккаунт. Участников добавляет владелец фильмотеки.</p><form id="login-form" class="comment-form"><label for="username">Логин</label><input class="login-input" id="username" autocomplete="username" required><label for="password">Пароль</label><input class="login-input" id="password" type="password" autocomplete="current-password" required><button class="primary" type="submit">Войти</button><div id="login-error" role="alert" class="hint"></div></form></section>';
}
async function refreshShared(manual=false){
 if(!shared||!me||busy||document.hidden||driveNeedsAuth)return;
 const snapshot=revision,previousLinks=JSON.stringify([drive.privateLinks,drive.privateIcons]);try{const data=await fetchSession();if(snapshot!==revision||busy||!me)return;if(previousLinks!==JSON.stringify([drive.privateLinks,drive.privateIcons]))refreshViewingLinks();if(!data?.user){me=null;wishReplyDrafts.clear();wishFollowupDrafts.clear();categoryDrafts.film='';categoryDrafts.feedback='';renderLogin();return}if(JSON.stringify(data.state)!==JSON.stringify(state)||JSON.stringify(data.profiles)!==JSON.stringify(profiles)){
   const activeRoute=route(),oldMyStatus=JSON.stringify(state.status[state.profile]||{});applyShared(data);updateHeader();
   if(activeRoute.view==='detail'&&filmById(activeRoute.id)&&$('#comments-list')){
     renderComments(activeRoute.id);renderWatchers(activeRoute.id);refreshRating(activeRoute.id);refreshActorFavorites();if($('#my-status'))$('#my-status').value=getStatus(state,activeRoute.id);
   }else if(activeRoute.view==='wishlist'&&$('#wish-list')){
     renderWishes();
   }else if(activeRoute.view==='actor'&&actorById(activeRoute.id)){
     refreshActorActions();
   }else if($('#grid')){
     renderGrid(true);if(oldMyStatus!==JSON.stringify(state.status[state.profile]||{})){const old=$('[data-carousel]')||$('.demo-banner+section');if(old){stopCarousel();old.outerHTML=hero();initCarousel()}}else refreshHeroRatings()
   }else render();
 }if(manual)toast('Обновлено')}catch(e){driveAuthExpired(e);if(manual&&!driveNeedsAuth)toast('Не удалось обновить данные')}
}
function updateStatus(id,value){if(shared){remoteAction({type:'status',film:id,status:value},()=>{renderWatchers(id);if(route().view==='catalog')renderCatalog();else if($('#my-status'))$('#my-status').value=getStatus(state,id);toast(labels[value])});return}if(setStatus(state,id,value)){persist();renderWatchers(id);toast(value==='none'?'Отметка снята':labels[value])}}
document.addEventListener('click',e=>{
  if(!e.target.closest('#notification-wrap'))closeNotifications();
  if(!e.target.closest('#mobile-profile'))closeMobileProfile();
  const b=e.target.closest('button');if(!b)return;
  const d=b.dataset;
  if(b.id==='presence-consent'){void togglePresence();return}
  if(b.id==='partner-presence'){b.focus();return}
  if(b.id==='mobile-profile-toggle'){const popup=$('#mobile-profile-popup');if(popup.hidden){updateMobileProfile();popup.hidden=false;b.setAttribute('aria-expanded','true')}else closeMobileProfile();return}
  if('descriptionSize' in d){descriptionSize=saveDescriptionSize(localStorage,d.descriptionSize);applyDescriptionSize();return}
  if(b.id==='notification-bell'){const popup=$('#notification-popup');if(popup.hidden){updateNotifications();popup.hidden=false;b.setAttribute('aria-expanded','true')}else closeNotifications();return}
  if(d.notificationKind){openNotification(d.notificationKind,d.notificationId);return}
  if(d.wishDoneRead&&shared){remoteAction({type:'notification-read',id:d.wishDoneRead},()=>{for(const el of main.querySelectorAll('[data-wish-done-read]'))if(el.dataset.wishDoneRead===d.wishDoneRead)el.remove()});return}
  if(d.feedbackOpen){openFeedbackAttachment(d.feedbackTicket,d.feedbackOpen,b);return}
  if(d.feedbackPreview!==undefined&&richFeedback()){
   const file=getFeedbackDraft(d.feedbackDraftId).files[Number(d.feedbackPreview)];if(file){const version=beginFeedbackImage(file.blob.name,b);showFeedbackBlob(file.blob,version)}return
  }
  if(d.feedbackRemove!==undefined&&richFeedback()&&!busy){const draft=getFeedbackDraft(d.feedbackDraftId);if(!draft.processing){draft.files.splice(Number(d.feedbackRemove),1);updateFeedbackDraftFiles(d.feedbackDraftId)}return}
  if(d.feedbackRead&&richFeedback()){markFeedbackRead(d.feedbackRead);return}
  if('close' in d){dismissModal();return}
  if('closeImage' in d){lightbox.close();return}
  if('closeTrailer' in d){trailerDialog.close();return}
  if('ratingValue' in d){updateRating(d.ratingFilm,Number(d.ratingValue));return}
  if(d.trailer){openTrailer(filmById(d.trailer),b);return}
  if('galleryPrev' in d){moveGallery(-1);return}
  if('galleryNext' in d){moveGallery(1);return}
  if('refresh' in d){refreshShared(true);return}
  if('driveOpen' in d){if(b.id==='mobile-drive-button')closeMobileProfile(true);openDriveDialog();return}
  if('driveConnect' in d){acceptDrive();return}
  if(b.id==='mobile-edit-profile'){closeMobileProfile(true);openProfileDialog(profileToggle());return}
  if('avatarRemove' in d){profileAvatarDraft='';profileCrop=null;profileDrag=null;updateProfilePreview(b.form);return}
  if('avatarCenter' in d&&profileCrop){profileCrop.cx=profileCrop.cy=.5;updateProfilePreview(b.form);return}
  if(b.id==='mobile-logout'&&driveMode){closeMobileProfile();leaveDrive();return}
  if(b.id==='mobile-logout'&&shared){closeMobileProfile();revision++;request('logout',{}).then(()=>{me=null;renderLogin()}).catch(e=>toast(e.message));return}
  if('loadMore' in d){appendGrid();return}
  if('carouselToggle' in d){carouselPaused=!carouselPaused;updateRotationButton();scheduleCarousel();return}
  if('carouselPrev' in d){moveSlide(-1);return}
  if('carouselNext' in d){moveSlide(1);return}
  if('carouselIndex' in d){selectSlide(Number(d.carouselIndex),true);return}
  if('showParticipants' in d){const panel=$('#show-participant-list');if(panel){const first=panel.querySelector('details');if(first&&!panel.querySelector('details[open]'))first.open=true;panel.scrollIntoView({block:'start',behavior:reducedMotion.matches?'instant':'smooth'});panel.focus({preventScroll:true})}return}
  if(d.actorPhoto!==undefined&&route().view==='actor'&&route().id===d.id){const a=actorById(d.id),i=Number(d.actorPhoto),stills=a?actorGalleryStills(a):[];if(stills[i])openGallery({stills},i,b,'actor');return}
  if(d.actorFavorite){toggleActorFavorite(d.actorFavorite,b);return}
  if('actorRetry' in d){render();return}
  if(d.actor&&isActorId(d.actor)){navigate(actorRoute(d.actor,d.actorFrom||null));return}
  if(d.actorFilter&&route().view==='actor'){const a=actorById(route().id);if(a&&['all','series','movie','library'].includes(d.actorFilter)){actorFilter=d.actorFilter;for(const x of main.querySelectorAll('[data-actor-filter]')){x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b))}renderActorCredits(a)}return}
  if(d.actorRequest){requestActorCredit(d.actorRequest,b);return}
  if(d.view){navigate(d.view);return}
  if(d.film){navigate('film/'+d.film);return}
  if('newWish' in d){wishCategory='film';wishFilter='pending';navigate('wishlist');requestAnimationFrame(()=>$('#wish-text')?.focus());return}
  if(b.id==='demo-info'||'info' in d){info();return}
  if(d.heroWant){const s=getStatus(state,d.heroWant);if(s==='none'||s==='want'){updateStatus(d.heroWant,s==='want'?'none':'want');if(!shared)renderCatalog()}else navigate('film/'+d.heroWant);return}
  if(d.filter){filters.status=d.filter;document.querySelectorAll('[data-filter]').forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b))});renderGrid();return}
  if('resetFilters' in d){resetFilters();return}
  if(d.detailPoster&&route().view==='detail'&&route().id===d.detailPoster){const f=filmById(d.detailPoster),im=f&&detailPosterStill(f);if(im)openGallery({stills:[im]},0,b,'poster');return}
  if(d.shot!==undefined){const f=filmById(d.id),i=Number(d.shot);if(!f?.stills[i])return;openGallery(f,i,b);return}
  if(d.deleteComment){confirmDelete('comments',d.deleteComment,b);return}
  if(d.deleteWish){confirmDelete('wishes',d.deleteWish,b);return}
  if(d.confirmDelete&&shared){const collection=d.confirmDelete,id=d.id,draft=$('#wish-text')?.value||'';dismissModal();remoteAction({type:collection==='comments'?'delete-comment':'delete-wish',id},()=>{if(collection==='comments')renderComments(route().id);else refreshWishes(draft);toast('Запись удалена')});return}
  if(d.confirmDelete){const draft=$('#wish-text')?.value||'';if(removeOwn(state,d.confirmDelete,d.id)){persist();if(d.confirmDelete==='comments')renderComments(route().id);else refreshWishes(draft);toast('Запись удалена')}dismissModal();return}
  if(d.wishCategory){if(!busy&&d.wishCategory!==wishCategory){categoryDrafts[wishCategory]=$('#wish-text')?.value||'';wishCategory=d.wishCategory;wishFilter='pending';refreshWishes(categoryDrafts[wishCategory]);}return}
  if(d.wishFilter){wishFilter=d.wishFilter;refreshWishes($('#wish-text')?.value||'');return}
  if(d.toggleWish&&shared&&isAdmin()){const w=state.wishes.find(x=>x.id===d.toggleWish);if(w){const draft=$('#wish-text')?.value||'';remoteAction({type:'wish-state',id:w.id,state:w.state==='pending'?'done':'pending'},()=>refreshWishes(draft))}return}
  if(d.toggleWish&&isAdmin()){const w=state.wishes.find(x=>x.id===d.toggleWish);if(w){w.state=w.state==='pending'?'done':'pending';persist();refreshWishes($('#wish-text')?.value||'');toast(w.state==='done'?'Пожелание отмечено готовым':'Пожелание в очереди')}return}
  if('copyWishes' in d){copyWishes();return}
  if('copyText' in d){const field=$('#wish-export');const t=field.value;const fallback=()=>{field.focus();field.select();try{if(document.execCommand('copy')){toast('Скопировано');return}}catch{}toast('Выделено — нажмите Ctrl+C')};if(navigator.clipboard?.writeText)navigator.clipboard.writeText(t).then(()=>toast('Скопировано')).catch(fallback);else fallback();return}
  if('downloadWishes' in d){const url=URL.createObjectURL(new Blob([pendingText(state,wishCategory)],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='watch-together-wishes.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return}
});
main.addEventListener('input',e=>{if(e.target.id==='search'){filters.query=e.target.value;renderGrid()}});
document.addEventListener('change',e=>{
  if(e.target.matches('[data-feedback-select]')){selectFeedbackFiles(e.target);return}
  if(e.target.id==='genre'){filters.genre=e.target.value;renderGrid()}
  if(e.target.id==='rating-sort'){filters.sort=e.target.value;renderGrid()}
  if(e.target.id==='my-status')updateStatus(e.target.dataset.statusFor,e.target.value);
});
main.addEventListener('input',e=>{
 if(wishCategory==='feedback'&&richFeedback()){
  if(e.target.id==='wish-text')getFeedbackDraft('new').text=e.target.value;
  if(e.target.id==='feedback-subject')getFeedbackDraft('new').subject=e.target.value;
  const reply=e.target.closest('.feedback-reply-form');if(reply&&e.target.matches('textarea'))getFeedbackDraft(reply.dataset.feedbackReply).text=e.target.value;
 }
 const form=e.target.closest('.wish-reply-form');if(form&&e.target.matches('textarea'))wishReplyDrafts.set(form.dataset.questionId,e.target.value);
 const followup=e.target.closest('.wish-followup-form');if(followup&&e.target.matches('textarea'))wishFollowupDrafts.set(followup.dataset.wishFollowup,e.target.value)});
main.addEventListener('submit',e=>{
  e.preventDefault();
  if(e.target.id==='login-form'&&shared){
   const username=$('#username').value,password=$('#password').value;
   if(busy)return;busy=true;revision++;request('login',{username,password}).then(data=>{applyShared(data);document.querySelectorAll('nav,.profile').forEach(el=>el.hidden=false);render();toast('Вы вошли')}).catch(e=>{if($('#login-error'))$('#login-error').textContent=e.message;$('#password').value=''}).finally(()=>busy=false);return;
  }
  if(e.target.id==='comment-form'&&shared){const id=e.target.dataset.id,input=$('#comment-text'),spoiler=$('#comment-spoiler');if(!input.value.trim())return;remoteAction({type:'comment',film:id,text:input.value,spoiler:spoiler.checked},()=>{input.value='';spoiler.checked=false;renderComments(id);toast('Комментарий добавлен')});return}
  if(e.target.matches('.feedback-reply-form')&&richFeedback()){submitFeedback(e.target,e.target.dataset.feedbackReply);return}
  if(e.target.id==='wish-form'&&wishCategory==='feedback'&&driveMode){if(richFeedback())submitFeedback(e.target,'new');else{toast('Для отправки обратной связи подключите Google Диск снова.');openDriveDialog()}return}
  if(e.target.matches('.wish-followup-form')&&richFeedback()){
    const id=e.target.dataset.wishFollowup,input=e.target.querySelector('textarea');if(!input.value.trim())return;
    remoteAction({type:'wish-followup',id,text:input.value},()=>{
      wishFollowupDrafts.delete(id);
      if(route().view==='wishlist'&&wishCategory==='film'){wishFilter='pending';refreshWishes($('#wish-text')?.value||'')}
      toast('Дополнение отправлено, пожелание снова в очереди')
    });return;
  }
  if(e.target.matches('.wish-reply-form')&&shared){
    const {wishId,questionId}=e.target.dataset,input=e.target.querySelector('textarea');if(!input.value.trim())return;
    remoteAction({type:'wish-reply',id:wishId,question:questionId,text:input.value},()=>{wishReplyDrafts.delete(questionId);renderWishes();toast('Ответ отправлен Пупсику')});return;
  }
  if(e.target.id==='wish-form'&&shared){const input=$('#wish-text');if(!input.value.trim())return;remoteAction({type:wishCategory==='feedback'?'feedback':'wish',text:input.value},()=>{categoryDrafts[wishCategory]='';wishFilter='pending';renderWishlist();$('#wish-text').focus();toast('Пожелание в очереди')});return}
  if(e.target.id==='comment-form'){const input=$('#comment-text'), spoiler=$('#comment-spoiler');if(addComment(state,e.target.dataset.id,input.value,spoiler.checked)){persist();input.value='';spoiler.checked=false;renderComments(e.target.dataset.id);toast('Комментарий добавлен')}else toast('Напишите комментарий')}
  if(e.target.id==='wish-form'){if(addWish(state,$('#wish-text').value,undefined,undefined,wishCategory)){categoryDrafts[wishCategory]='';persist();wishFilter='pending';renderWishlist();$('#wish-text').focus();toast('Пожелание в очереди')}else toast('Введите название или ссылку')}
});
window.addEventListener('hashchange',()=>{if(releaseDialog.open)releaseDialog.close();closeMobileProfile();if(trailerDialog.open)trailerDialog.close();if(lightbox.open)lightbox.close();render();if(route().view==='catalog'&&savedCatalogView?.filters===JSON.stringify(filters)){while(gridRendered<savedCatalogView.count&&gridRendered<gridResults.length)appendGrid();window.scrollTo(0,savedCatalogView.scrollY);savedCatalogView=null}else window.scrollTo(0,0);finishNotificationNavigation()});
window.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(!$('#mobile-profile-popup').hidden)closeMobileProfile(true);if(!$('#notification-popup').hidden){closeNotifications();$('#notification-bell').focus()}});
matchMedia('(max-width:760px)').addEventListener('change',()=>{closeMobileProfile();closeNotifications()});
window.addEventListener('storage',e=>{if(e.key===DESCRIPTION_SIZE_KEY||e.key===null){descriptionSize=readDescriptionSize(localStorage);applyDescriptionSize()}if(!shared&&(e.key===GUEST_FAVORITES_KEY||e.key===null))refreshActorFavorites();if(!shared&&e.key===key){const selected=state.profile;state=readState(localStorage);state.profile=selected;render();toast('Данные обновлены из другой вкладки')}});
modal.addEventListener('click',e=>{if(e.target===modal)dismissModal()});
let galleryFilm=null,galleryIndex=0,frameTouch=null;
function updateGallery(){
  const stills=galleryFilm?.stills||[],im=stills[galleryIndex];if(!im)return;
  const image=$('#large-image'),source=$('#large-source'),uhdSource=$('#uhd-source'),full=imageUrl(im.full||im.url),large=imageUrl(im.large||''),uhd=imageUrl(im.uhd||'');
  // Remove the previous frame before changing picture sources/referrer policy.
  image.removeAttribute('src');clearMediaSources(image);
  mediaAttempts.delete(image);delete image.dataset.mediaKind;delete image.dataset.mediaAlternatives;delete image.dataset.mediaPrimary;delete image.dataset.mediaMemoryKey;delete image.dataset.mediaInitialIndex;
  const alternatives=mediaAlternatives(im.fallbacks,'gallery');
  image.classList.remove('image-error');
  image.alt=im.caption;
  if(safeUrl(im.sourceUrl))appendMediaSource($('#image-caption'),im,im.caption+' · ');
  else $('#image-caption').textContent=im.caption+' · '+(im.sourceLabel||'TVmaze');
  $('#image-count').textContent=(galleryIndex+1)+' / '+stills.length;
  if(alternatives.length){
   // A selected alternate thumbnail represents a different scene. Open that same
   // alternate in full size rather than a different original frame.
   image.dataset.mediaKind='gallery';image.dataset.mediaAlternatives=JSON.stringify(alternatives);
   delete image.dataset.fallback;delete image.dataset.fallbackCaption;delete image.dataset.retried;
   image.referrerPolicy='no-referrer';
   const thumb=galleryFilm?.id===route().id?document.querySelector('.shot[data-shot="'+galleryIndex+'"] img'):null;
   const primary={url:full,large,uhd,caption:im.caption,sourceLabel:im.sourceLabel||'TVmaze',sourceUrl:safeUrl(im.sourceUrl)};
   const key=mediaSourceKey('gallery',primary,alternatives);
   image.dataset.mediaPrimary=JSON.stringify(primary);image.dataset.mediaMemoryKey=key;
   // If a visible thumbnail shows a scene, the gallery must open that same scene.
   const i=thumb?Number(thumb.dataset.activeFallback??-1):rememberedMedia.get(key,alternatives.length);
   if(i>=0&&i<alternatives.length){const st=mediaState(image);st.startedRemembered=true;if(!applyMediaRecord(image,st,alternatives[i],i))mediaFailed(image)}
   else{
    const st=mediaState(image);
    // Pick the viewport-appropriate explicit source; unlike transiently changing
    // picture sources, this never requests the previous frame again.
    if(!applyMediaRecord(image,st,primary,-1)&&!attemptMediaFallback(image))mediaFailed(image);
   }
  }else{
   if(!lightbox.classList.contains('actor-photo-lightbox')&&!lightbox.classList.contains('poster-lightbox'))image.removeAttribute('referrerpolicy');
   if(uhd)uhdSource.srcset=uhd;else uhdSource.removeAttribute('srcset');
   image.dataset.fallback=localImageUrl(im.full)||localImageUrl(im.url)||imageUrl(im.fallback)||'';image.dataset.fallbackCaption=im.fallbackSourceLabel?im.caption+' · '+im.fallbackSourceLabel:'';delete image.dataset.retried;
   if(large)source.srcset=large;else source.removeAttribute('srcset');image.src=full||'';
  }
  lightbox.querySelectorAll('.gallery-arrow').forEach(b=>b.hidden=stills.length<2);
}
function setImageGalleryMode(mode){
 const actor=mode==='actor',poster=mode==='poster';
 lightbox.classList.toggle('actor-photo-lightbox',actor);
 lightbox.classList.toggle('poster-lightbox',poster);
 lightbox.setAttribute('aria-label',actor?'Фотографии актёра':poster?'Просмотр постера':'Просмотр кадров');
 lightbox.querySelector('[data-close-image]').setAttribute('aria-label',actor?'Закрыть фото':poster?'Закрыть постер':'Закрыть кадр');
 lightbox.querySelector('[data-gallery-prev]').setAttribute('aria-label',actor?'Предыдущее фото':'Предыдущий кадр');
 lightbox.querySelector('[data-gallery-next]').setAttribute('aria-label',actor?'Следующее фото':'Следующий кадр');
 const image=$('#large-image');if(actor||poster)image.referrerPolicy='no-referrer';else image.removeAttribute('referrerpolicy');
}
function openGallery(f,i,trigger,mode='frames'){galleryFilm=f;galleryIndex=i;lastFocus=trigger;setImageGalleryMode(mode);updateGallery();lightbox.showModal();lightbox.querySelector('[data-close-image]').focus()}
function moveGallery(delta){if(!galleryFilm||!lightbox.open)return;const n=galleryFilm.stills.length;galleryIndex=(galleryIndex+delta+n)%n;updateGallery()}
lightbox.addEventListener('close',()=>{galleryFilm=null;frameTouch=null;$('#large-source').removeAttribute('srcset');$('#uhd-source').removeAttribute('srcset');$('#large-image').removeAttribute('src');delete $('#large-image').dataset.fallback;delete $('#large-image').dataset.fallbackCaption;delete $('#large-image').dataset.retried;delete $('#large-image').dataset.mediaKind;delete $('#large-image').dataset.mediaAlternatives;delete $('#large-image').dataset.mediaPrimary;delete $('#large-image').dataset.mediaMemoryKey;delete $('#large-image').dataset.mediaInitialIndex;mediaAttempts.delete($('#large-image'));setImageGalleryMode('frames');lastFocus?.focus?.()});
lightbox.addEventListener('click',e=>{if(e.target===lightbox)lightbox.close()});
lightbox.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();moveGallery(e.key==='ArrowLeft'?-1:1)}});
const stage=$('.gallery-stage',lightbox);
stage.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'||e.pointerType==='pen'){frameTouch={id:e.pointerId,x:e.clientX,y:e.clientY}}});
stage.addEventListener('pointerup',e=>{if(!frameTouch||frameTouch.id!==e.pointerId)return;const dx=e.clientX-frameTouch.x,dy=e.clientY-frameTouch.y;frameTouch=null;if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.25)moveGallery(dx<0?1:-1)});
stage.addEventListener('pointercancel',()=>{frameTouch=null});
document.addEventListener('load',e=>{
 const image=e.target;
 if(image?.tagName!=='IMG'||!image.isConnected||!image.dataset.mediaMemoryKey||!image.naturalWidth)return;
 const state=mediaState(image),actual=absoluteImage(image.currentSrc||image.src);
 if(state.index>=0&&state.active&&[state.active.url,state.active.large,state.active.uhd].some(u=>u&&absoluteImage(u)===actual)){
  rememberedMedia.remember(state.key,state.index);
  if(image.dataset.mediaKind==='thumbnail')setMediaCaption(image,state.active,state.index);
 }else if(state.index<0&&state.primary&&[state.primary.url,state.primary.large,state.primary.uhd].some(u=>u&&absoluteImage(u)===actual)){
  rememberedMedia.forget(state.key);
 }
},true);
document.addEventListener('error',e=>{
 const image=e.target;if(image.tagName!=='IMG'||!image.isConnected)return;
 if(image.dataset.mediaKind){if(image.id==='large-image'&&!galleryFilm)return;if(!attemptMediaFallback(image))mediaFailed(image);return}
 if(image.matches('.private-provider-icon')){image.replaceWith(document.createTextNode(image.dataset.iconFallback||'•'));return}
 // Remove failed responsive sources so the local img src takes over in both views.
 if(image.matches('picture > img.hero-art') && localImageUrl(image.getAttribute('src')) && image.parentElement.querySelector('source[srcset]')){
  image.parentElement.querySelectorAll('source[srcset]').forEach(s=>s.removeAttribute('srcset'));
  return;
 }
 if(image.id==='large-image'&&!galleryFilm)return;
 if(image.id==='large-image'&&lightbox.open&&image.dataset.fallback&&!image.dataset.retried){
  image.dataset.retried='1';$('#large-source').removeAttribute('srcset');$('#uhd-source').removeAttribute('srcset');if(image.dataset.fallbackCaption)$('#image-caption').textContent=image.dataset.fallbackCaption;image.src=image.dataset.fallback;return;
 }
 const posterFallback=imageUrl(image.dataset.posterFallback);if(posterFallback){delete image.dataset.posterFallback;image.src=posterFallback;return}
 image.classList.add('image-error');
},true);
// A CDN can stall instead of emitting an error. Start the timeout only once the
// chosen image is in flight, connected, and (for lazy images) enters the viewport.
const mediaLoadingSince=new WeakMap();
const mediaTimeoutMs=12000;
setInterval(()=>{
 if(document.hidden)return;
 for(const image of document.querySelectorAll('img[data-media-kind]')){
  if(!image.isConnected||image.complete||image.classList.contains('image-error')||(image.id==='large-image'&&!lightbox.open)){mediaLoadingSince.delete(image);continue}
  const current=selectedMediaUrl(image);
  if(!current)continue;
  if(image.loading==='lazy'){const b=image.getBoundingClientRect();if(!b.width||!b.height||b.bottom<0||b.top>innerHeight||b.right<0||b.left>innerWidth)continue}
  const last=mediaLoadingSince.get(image);
  if(!last||last.url!==current){mediaLoadingSince.set(image,{url:current,since:performance.now()});continue}
  if(performance.now()-last.since>=mediaTimeoutMs){
   mediaLoadingSince.delete(image);if(!attemptMediaFallback(image))mediaFailed(image);
  }
 }
},1000);
let trailerTrigger=null;
function openTrailer(f,trigger){
 if(!f)return;
 const video=trailerOptions(f.id).find(t=>t.id===trigger.dataset.videoId);
 if(!video)return;
 const {id,label}=video,url=trailerEmbed(id);if(!url)return;
 lastFocus=trigger;trailerTrigger=trigger;
 $('#trailer-title').textContent=f.title+' · '+label;
 $('#trailer-original').href=trailerUrl(id);
 const frame=document.createElement('iframe');frame.title=f.title+' — '+label;
 frame.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen';
 frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';frame.src=url;
 $('#trailer-player').replaceChildren(frame);
 trailerDialog.showModal();trailerDialog.querySelector('[data-close-trailer]').focus();
}
trailerDialog.addEventListener('close',()=>{$('#trailer-player').replaceChildren();$('#trailer-original').removeAttribute('href');trailerTrigger?.focus?.();trailerTrigger=null});
trailerDialog.addEventListener('click',e=>{if(e.target===trailerDialog)trailerDialog.close()});
async function boot(){
 try{
  // No Google popup on reload. Only restore a short-lived token from this tab, if present.
  try{
   const restored=await drive.restore();
   if(restored){driveMode=true;driveNeedsAuth=false;applyShared(restored);$('#demo-info').hidden=true;$('#footer-version').textContent='Версия 0.5.59 · Общий режим Google';render();drivePoller.start();return}
  }catch(error){driveNeedsAuth=true;toast('Не удалось восстановить вход. Подключите Google снова.')}
  const data=await fetchSession();
  if(data){applyShared(data);$('#demo-info').hidden=true;$('#footer-version').textContent='Версия 0.5.59 · Общий режим';if(!me){renderLogin();return}}
  render();if(!shared)prepareDrive();
 }catch{main.innerHTML='<div class="panel"><h2>Сервис недоступен</h2><p class="hint">Не удалось подключиться к хранилищу. Обновите страницу позже.</p></div>'}
}
document.addEventListener('visibilitychange',()=>{refreshReleaseHistory();if(!driveMode)refreshShared()});
setInterval(()=>{if(!driveMode&&!document.activeElement?.matches('input,textarea,select')&&!modal.open&&!lightbox.open&&!trailerDialog.open)refreshShared()},20000);
// Register independently of startup. Cache only exact public photos, never OAuth/API/HTML/JS.
if('serviceWorker' in navigator)navigator.serviceWorker.register('./poster-cache.js',{scope:'./',updateViaCache:'none'}).catch(()=>{});
boot();

document.addEventListener('change',e=>{if(e.target.id==='actor-sort'&&route().view==='actor'&&['significance','rating','newest'].includes(e.target.value)){actorSort=e.target.value;const a=actorById(route().id);if(a)renderActorCredits(a)}});
