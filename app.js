import {catalog} from './catalog.js';
import {profiles,labels,readState,saveState,setStatus,getStatus,addComment,addWish,removeOwn,filterCatalog,pendingText, safeUrl,key} from './model.js';

import {fetchSession,request} from './shared.js';
let shared=false, me=null, busy=false, revision=0;
const $=(s,el=document)=>el.querySelector(s);
const main=$('#main'), modal=$('#modal'),lightbox=$('#lightbox');
let state=readState(localStorage), filters={query:'',status:'all',genre:'all'}, wishFilter='pending', toastTimer, lastFocus;
const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
const imageUrl=url=>typeof url==='string'&&/^\.\/assets\/\d+-(poster|backdrop|still-\d+)\.webp$/.test(url)?url:safeUrl(url);
const img=(url,alt,attrs='')=>imageUrl(url)?`<img src="${esc(imageUrl(url))}" alt="${esc(alt)}" ${attrs} draggable="false" referrerpolicy="no-referrer">`:'';
const formatDate=t=>{try{return new Date(t).toLocaleDateString('ru-RU',{day:'numeric',month:'short'})}catch{return ''}};
const avatar=p=>`<span class="avatar ${p==='friend'?'friend':''}" aria-label="${esc(profiles[p].name)}">${profiles[p].letter}</span>`;
const statusOptions=selected=>Object.entries(labels).map(([v,l])=>`<option value="${v}" ${v===selected?'selected':''}>${l}</option>`).join('');
const external=(url,label,cls='source-link')=>safeUrl(url)?`<a href="${esc(safeUrl(url))}" class="${cls}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`:'';
const filmById=id=>catalog.find(f=>f.id===id);
function toast(message){const t=$('#toast');t.textContent=message;t.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('visible'),2800)}
function persist(){if(shared)return; if(!saveState(localStorage,state))toast('Не удалось сохранить в браузере. Изменения пока только в этой вкладке.');updateHeader()}
function updateHeader(){
  if(shared){
    $('#profile').hidden=true;$('#shared-name').hidden=false;$('#shared-name').textContent=me.name;$('#logout').hidden=false;
    $('#profile-avatar').textContent=profiles[state.profile].letter;$('#wish-count').textContent=state.wishes.filter(w=>w.state==='pending').length;return;
  }
  $('#profile').value=state.profile;const av=$('#profile-avatar');av.textContent=profiles[state.profile].letter;av.classList.toggle('friend',state.profile==='friend');$('#wish-count').textContent=state.wishes.filter(w=>w.state==='pending').length;
}
function route(){const hash=location.hash.slice(1);return hash.startsWith('film/')?{view:'detail',id:hash.slice(5)}:hash==='wishlist'?{view:'wishlist'}:{view:'catalog'}}
function navigate(hash){if(location.hash==='#'+hash){render();window.scrollTo(0,0)}else location.hash=hash}
function render(){
  if(shared&&!me){renderLogin();return}
  const r=route();updateHeader();
  document.querySelectorAll('.nav-link').forEach(n=>{const active=n.dataset.view===(r.view==='detail'?'catalog':r.view);n.classList.toggle('active',active);if(active)n.setAttribute('aria-current','page');else n.removeAttribute('aria-current')});
  if(r.view==='detail'&&filmById(r.id))renderDetail(filmById(r.id));
  else if(r.view==='wishlist')renderWishlist();
  else renderCatalog();
  document.title=(r.view==='detail'&&filmById(r.id)?filmById(r.id).title+' · ':r.view==='wishlist'?'Пожелания · ':'')+'Смотрим вместе';
}
function hero(){
  const f=catalog[0],s=getStatus(state,f.id);
  return `<section class="hero" aria-label="Рекомендуем из нашей полки">${img(f.backdrop,'','class="hero-art" fetchpriority="high"')}
    <div class="hero-copy"><div class="eyebrow">◈ &nbsp; СЕГОДНЯ НА ПОЛКЕ</div><h1>${esc(f.title)}</h1><p class="sub">${f.year} · ${f.country} · ${f.episodes} серий</p><p>${esc(f.description)}</p><div class="hero-actions"><button class="primary" data-film="${f.id}">▶ &nbsp; Подробнее</button><button class="secondary ${s==='want'?'secondary-mode':''}" data-hero-want="${f.id}">${s==='want'?'✓ В моём списке':s==='none'?'+ Хочу посмотреть':labels[s]}</button></div></div></section>`
}
function renderCatalog(){
  const genres=[...new Set(catalog.flatMap(f=>f.genres))].sort((a,b)=>a.localeCompare(b,'ru'));
  main.innerHTML=`<div class="demo-banner">${shared?'<span><strong>Закрытый круг</strong> · Общая фильмотека</span><button class="text-btn" data-refresh>Обновить</button>':'<span><strong>Демо</strong> · Тестовые профили и комментарии</span><button class="text-btn" data-info>Что это значит?</button>'}</div>${hero()}
  <div class="section-head"><div><div class="eyebrow">НАША КОЛЛЕКЦИЯ</div><h2>Что посмотрим?</h2><p id="result-count"></p></div><label class="search"><span aria-hidden="true">⌕</span><span class="sr">Найти фильм, сериал или актёра</span><input id="search" type="search" placeholder="Название, жанр, актёр…" value="${esc(filters.query)}" autocomplete="off"></label></div>
  <div class="filters" aria-label="Фильтры"><div role="group" aria-label="Мои статусы">${[['all','Все'],['want','Хочу посмотреть'],['watching','Смотрю'],['watched','Посмотрено']].map(([k,l])=>`<button class="filter ${filters.status===k?'active':''}" aria-pressed="${filters.status===k}" data-filter="${k}">${l}</button>`).join(' ')}</div><label class="sr" for="genre">Жанр</label><select id="genre"><option value="all">Все жанры</option>${genres.map(g=>`<option value="${esc(g)}" ${filters.genre===g?'selected':''}>${esc(g)}</option>`).join('')}</select><button class="secondary smallbtn" data-new-wish>＋ Предложить фильм</button></div>
  <div class="grid" id="grid"></div>`;renderGrid();
}
function renderGrid(){
  const grid=$('#grid');if(!grid)return;
  const results=filterCatalog(catalog,state,filters);
  $('#result-count').textContent='В коллекции '+catalog.length+' · найдено '+results.length;
  grid.innerHTML=results.length?results.map(f=>{
    const s=getStatus(state,f.id), cs=state.comments.filter(c=>c.film===f.id), people=Object.keys(profiles).filter(p=>getStatus(state,f.id,p)!=='none');
    return `<article class="card"><button class="poster-link" data-film="${f.id}" aria-label="Открыть ${esc(f.title)}">${img(f.poster,f.title,'loading="lazy"')}${s==='none'?'':`<span class="badge ${s}">${esc(labels[s])}</span>`}</button><div class="card-body"><button class="card-title" data-film="${f.id}">${esc(f.title)}</button><div class="meta">${f.year} · ${f.episodes} сер. · ${esc(f.genres[0])}</div><div class="chatter"><span class="mini-avatars">${people.map(avatar).join('')}</span><span>${cs.length?'💬 '+cs.length:'Без обсуждения'}</span></div></div></article>`
  }).join(''):'<div class="empty"><h3>Ничего не нашли</h3><p>Попробуйте другое название или снимите фильтры.</p><button class="secondary" data-reset-filters>Сбросить фильтры</button></div>';
}
function renderDetail(f){
  const s=getStatus(state,f.id);
  main.innerHTML=`<div class="detail-top"><button class="back" data-view="catalog">← &nbsp; В фильмотеку</button><span class="meta">Дорамы / ${esc(f.title)}</span></div>
    <section class="hero detail-hero">${img(f.backdrop,'','class="hero-art" fetchpriority="high"')}<div class="detail-layout">${img(f.poster,f.title,'class="detail-poster"')}<div class="detail-summary"><div class="eyebrow">${esc(f.type)} · ${esc(f.country)}</div><h1>${esc(f.title)}</h1><p class="original">${esc(f.original)}</p><div class="fact-row">${[f.year,f.episodes+' серий','~'+f.runtime+' мин/серия',...f.genres].map(x=>`<span class="fact">${esc(x)}</span>`).join('')}</div><p class="description">${esc(f.description)}</p><div class="actor-line"><strong>В ролях:</strong> ${esc(f.cast.join(', '))}</div><div class="status-wrap"><label class="sr" for="my-status">Мой статус просмотра</label><select id="my-status" class="status-select" data-status-for="${f.id}">${statusOptions(s)}</select>${f.watch?external(f.watch,'▶ '+f.watchLabel,'primary'):external(f.source,'О фильме ↗','secondary')}</div></div></div></section>
    <div class="detail-bottom"><div><section class="panel"><h2>Кадры</h2><div class="shots">${f.stills.map((im,i)=>`<button class="shot" data-shot="${i}" data-id="${f.id}" aria-label="${esc(im.caption)}">${img(im.url,im.caption,'loading="lazy"')}</button>`).join('')}</div><div class="source-links">${external(f.source,'Карточка и фотографии: TVmaze')}${f.watch?external(f.watch,'Официальная страница просмотра'):''}</div></section><section class="panel comments" id="comments"><h2>Обсуждение</h2><div id="comments-list"></div><form class="comment-form" id="comment-form" data-id="${f.id}"><label class="sr" for="comment-text">Комментарий</label><textarea class="field" id="comment-text" required maxlength="1500" placeholder="Что думаешь об этой дораме?"></textarea><div class="form-actions"><label class="check"><input type="checkbox" id="comment-spoiler"> Есть спойлер</label><button class="primary" type="submit">Отправить</button></div></form></section></div><aside><section class="panel"><h2>Наш круг</h2><div class="watch-list" id="watch-list"></div><p class="hint">Каждый отмечает свой просмотр. Статусы других участников видны отдельно.</p></section><section class="panel comments"><h2>Ссылки</h2>${f.watch?external(f.watch,f.watchLabel):'<p class="hint">Ссылка на просмотр пока не добавлена.</p>'}<p class="hint">Доступность зависит от страны и сервиса. Сайт не хранит видео.</p>${external(f.source,'Информация о дораме')}</section></aside></div>`;
  renderComments(f.id);renderWatchers(f.id);
}
function renderWatchers(id){const el=$('#watch-list');if(el)el.innerHTML=Object.keys(profiles).map(p=>{const s=getStatus(state,id,p);return `<div class="watch-row">${avatar(p)}<span class="watch-name">${esc(profiles[p].name)}${p===state.profile?' (вы)':''}</span><span class="state-text ${s}">${esc(labels[s])}</span></div>`}).join('')}
function renderComments(id){
  const el=$('#comments-list');if(!el)return;
  const comments=state.comments.filter(c=>c.film===id);
  el.innerHTML=comments.length?comments.map(c=>`<article class="comment">${avatar(c.user)}<div class="comment-content"><div class="comment-head"><strong>${esc(profiles[c.user].name)}</strong><span class="date">${esc(formatDate(c.time))}</span>${c.user===state.profile?'<button class="text-btn delete" data-delete-comment="'+esc(c.id)+'">Удалить</button>':''}</div>${c.spoiler?'<details><summary class="hint">⚠ Спойлер — показать</summary><p>'+esc(c.text)+'</p></details>':'<p>'+esc(c.text)+'</p>'}</div></article>`).join(''):'<p class="hint">Пока тихо. Напишите первое впечатление!</p>';
}
function renderWishlist(){
  const count=state.wishes.filter(w=>w.state==='pending').length;
  main.innerHTML=`<div class="demo-banner">${shared?'<span><strong>Закрытый круг</strong> · Общие пожелания</span><button class="text-btn" data-refresh>Обновить</button>':'<span><strong>Демо</strong> · Пожелания пока сохраняются в этом браузере</span><button class="text-btn" data-info>Подробнее</button>'}</div><div class="wish-header"><div><div class="eyebrow">ИДЕИ НА БУДУЩЕЕ</div><h1>Пожелания</h1><p>Кидайте названия или ссылки — позже соберём из них красивые карточки.</p></div><button class="secondary" data-copy-wishes ${count?'':'disabled'}>⧉ &nbsp; Скопировать для Пупсика</button></div>
  <div class="wish-layout"><section class="panel"><h2>Предложить фильм или дораму</h2><form id="wish-form" class="comment-form"><label class="sr" for="wish-text">Название, ссылка или произвольный текст</label><textarea class="field" id="wish-text" required maxlength="2000" rows="4" placeholder="Например: Алхимия душ, Деловое предложение, ссылка на интересную дораму…"></textarea><div class="form-actions"><span class="hint">Можно написать сразу несколько названий.</span><button type="submit" class="primary">＋ Добавить</button></div></form><hr style="border:0;border-top:1px solid var(--line);margin:24px 0"><div class="filters"><button class="filter ${wishFilter==='pending'?'active':''}" data-wish-filter="pending" aria-pressed="${wishFilter==='pending'}">Ожидают (${count})</button><button class="filter ${wishFilter==='done'?'active':''}" data-wish-filter="done" aria-pressed="${wishFilter==='done'}">Готово</button></div><div class="wish-list" id="wish-list"></div></section><aside class="panel"><h2>Как это работает</h2><p class="hint"><strong>1.</strong> Каждый добавляет идеи свободным текстом.<br><br><strong>2.</strong> По вашей команде Пупсик изучает список и создаёт карточки с описаниями, постерами и ссылками.<br><br><strong>3.</strong> Готовые пожелания уходят в обработанные.</p><p class="hint">${shared?'Автоматизация пока отключена. Запросы сохраняются в общей очереди.':'Автоматизация и настоящее общее хранилище пока не подключены. Демо позволяет проверить сам сценарий.'}</p></aside></div>`;
  renderWishes();
}
function renderWishes(){
  const el=$('#wish-list');if(!el)return;
  const list=state.wishes.filter(w=>w.state===wishFilter);
  el.innerHTML=list.length?list.map(w=>`<article class="wish-item"><div class="comment-head">${avatar(w.user)}<strong>${esc(profiles[w.user].name)}</strong><span class="date">${esc(formatDate(w.time))}</span><span class="pill ${w.state}">${w.state==='done'?'Готово':'В очереди'}</span></div><p>${esc(w.text)}</p><div class="wish-actions">${isAdmin()?'<button class="smallbtn" data-toggle-wish="'+esc(w.id)+'">'+(w.state==='pending'?'Отметить готовым':'Вернуть в очередь')+'</button>':''}${w.user===state.profile?'<button class="text-btn delete" data-delete-wish="'+esc(w.id)+'">Удалить</button>':''}</div></article>`).join(''):`<div class="empty"><h3>${wishFilter==='pending'?'Очередь пуста':'Пока нет обработанных'}</h3><p>${wishFilter==='pending'?'Добавьте название или ссылку выше.':'Завершённые пожелания появятся здесь.'}</p></div>`;
}
function openModal(title,content,trigger=document.activeElement){lastFocus=trigger;$('#modal-body').innerHTML=`<h2 id="modal-title">${esc(title)}</h2>${content}`;modal.showModal()}
function dismissModal(){modal.close();lastFocus?.focus?.()}
function info(){openModal('Это первая версия',`<p>Алекс и Друг — демонстрационные профили. Можно переключаться между ними, проверять общие комментарии и разные статусы.</p><p>Изменения сохраняются только в этом браузере. Это не настоящие аккаунты, и данные не передаются другим устройствам. В исходниках нет личных данных.</p><p>Пожелания можно скопировать и отправить Пупсику вручную. Telegram и автоматическое создание карточек пока отключены.</p><button class="secondary" data-close>Понятно</button>`)}
function confirmDelete(collection,id,trigger){openModal('Удалить запись?',`<p>Удалится только эта ваша запись. Остальные комментарии и пожелания не изменятся.</p><div class="form-actions"><button class="secondary" data-close>Отмена</button><button class="primary" data-confirm-delete="${collection}" data-id="${esc(id)}">Удалить</button></div>`,trigger)}
function refreshWishes(keepText=''){renderWishlist();$('#wish-text').value=keepText}
function copyWishes(){const t=pendingText(state);if(!t)return;openModal('Список для Пупсика',`<p>Скопируйте этот текст и пришлите в чат. Я найду информацию и добавлю карточки в каталог.</p><textarea class="field" id="wish-export" readonly rows="8">${esc(t)}</textarea><div class="form-actions" style="margin-top:12px"><button class="secondary" data-download-wishes>Скачать .txt</button><button class="primary" data-copy-text>Копировать</button></div>`)}
function resetFilters(){filters={query:'',status:'all',genre:'all'};renderCatalog()}
function isAdmin(){return shared?!!me?.admin:state.profile==='alex'}
function applyShared(data){shared=true;me=data.user;if(!me)return;for(const p of Object.keys(profiles))delete profiles[p];Object.assign(profiles,data.profiles);state=data.state}
async function remoteAction(action,done){
 if(busy)return false;busy=true;revision++;
 try{const data=await request('action',action);applyShared(data);updateHeader();done?.();return true}catch(e){toast(e.message);return false}finally{busy=false}
}
function renderLogin(){
 document.querySelectorAll('nav,.profile').forEach(el=>el.hidden=true);
 main.innerHTML='<section class="panel login-panel"><div class="eyebrow">ЗАКРЫТЫЙ КРУГ</div><h1>Смотрим вместе</h1><p class="hint">Войдите в свой аккаунт. Участников добавляет владелец фильмотеки.</p><form id="login-form" class="comment-form"><label for="username">Логин</label><input class="login-input" id="username" autocomplete="username" required><label for="password">Пароль</label><input class="login-input" id="password" type="password" autocomplete="current-password" required><button class="primary" type="submit">Войти</button><div id="login-error" role="alert" class="hint"></div></form></section>';
}
async function refreshShared(manual=false){
 if(!shared||!me||busy||document.hidden)return;
 const snapshot=revision;try{const data=await fetchSession();if(snapshot!==revision||busy||!me)return;if(!data?.user){me=null;renderLogin();return}if(JSON.stringify(data.state)!==JSON.stringify(state)){
   const draft=$('#comment-text')?.value,wish=$('#wish-text')?.value,spoiler=$('#comment-spoiler')?.checked;
   applyShared(data);render();
   if(draft!==undefined&&$('#comment-text')){$('#comment-text').value=draft;$('#comment-spoiler').checked=spoiler}
   if(wish!==undefined&&$('#wish-text'))$('#wish-text').value=wish;
 }if(manual)toast('Обновлено')}catch(e){if(manual)toast('Не удалось обновить данные')}
}
function updateStatus(id,value){if(shared){remoteAction({type:'status',film:id,status:value},()=>{renderWatchers(id);if(route().view==='catalog')renderCatalog();else if($('#my-status'))$('#my-status').value=getStatus(state,id);toast(labels[value])});return}if(setStatus(state,id,value)){persist();renderWatchers(id);toast(value==='none'?'Отметка снята':labels[value])}}
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  const d=b.dataset;
  if('close' in d){dismissModal();return}
  if('closeImage' in d){lightbox.close();lastFocus?.focus?.();return}
  if('refresh' in d){refreshShared(true);return}
  if(b.id==='logout'&&shared){revision++;request('logout',{}).then(()=>{me=null;renderLogin()}).catch(e=>toast(e.message));return}
  if(d.view){navigate(d.view);return}
  if(d.film){navigate('film/'+d.film);return}
  if('newWish' in d){navigate('wishlist');requestAnimationFrame(()=>$('#wish-text')?.focus());return}
  if(b.id==='demo-info'||'info' in d){info();return}
  if(d.heroWant){const s=getStatus(state,d.heroWant);if(s==='none'||s==='want'){updateStatus(d.heroWant,s==='want'?'none':'want');if(!shared)renderCatalog()}else navigate('film/'+d.heroWant);return}
  if(d.filter){filters.status=d.filter;document.querySelectorAll('[data-filter]').forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b))});renderGrid();return}
  if('resetFilters' in d){resetFilters();return}
  if(d.shot!==undefined){const f=filmById(d.id),im=f?.stills[Number(d.shot)];if(!im||!imageUrl(im.full))return;lastFocus=b;$('#large-image').src=im.full;$('#large-image').alt=im.caption;$('#image-caption').textContent=im.caption+' · TVmaze';lightbox.showModal();return}
  if(d.deleteComment){confirmDelete('comments',d.deleteComment,b);return}
  if(d.deleteWish){confirmDelete('wishes',d.deleteWish,b);return}
  if(d.confirmDelete&&shared){const collection=d.confirmDelete,id=d.id,draft=$('#wish-text')?.value||'';dismissModal();remoteAction({type:collection==='comments'?'delete-comment':'delete-wish',id},()=>{if(collection==='comments')renderComments(route().id);else refreshWishes(draft);toast('Запись удалена')});return}
  if(d.confirmDelete){const draft=$('#wish-text')?.value||'';if(removeOwn(state,d.confirmDelete,d.id)){persist();if(d.confirmDelete==='comments')renderComments(route().id);else refreshWishes(draft);toast('Запись удалена')}dismissModal();return}
  if(d.wishFilter){wishFilter=d.wishFilter;refreshWishes($('#wish-text')?.value||'');return}
  if(d.toggleWish&&shared&&isAdmin()){const w=state.wishes.find(x=>x.id===d.toggleWish);if(w){const draft=$('#wish-text')?.value||'';remoteAction({type:'wish-state',id:w.id,state:w.state==='pending'?'done':'pending'},()=>refreshWishes(draft))}return}
  if(d.toggleWish&&isAdmin()){const w=state.wishes.find(x=>x.id===d.toggleWish);if(w){w.state=w.state==='pending'?'done':'pending';persist();refreshWishes($('#wish-text')?.value||'');toast(w.state==='done'?'Пожелание отмечено готовым':'Пожелание в очереди')}return}
  if('copyWishes' in d){copyWishes();return}
  if('copyText' in d){const field=$('#wish-export');const t=field.value;const fallback=()=>{field.focus();field.select();try{if(document.execCommand('copy')){toast('Скопировано');return}}catch{}toast('Выделено — нажмите Ctrl+C')};if(navigator.clipboard?.writeText)navigator.clipboard.writeText(t).then(()=>toast('Скопировано')).catch(fallback);else fallback();return}
  if('downloadWishes' in d){const url=URL.createObjectURL(new Blob([pendingText(state)],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='watch-together-wishes.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return}
});
main.addEventListener('input',e=>{if(e.target.id==='search'){filters.query=e.target.value;renderGrid()}});
document.addEventListener('change',e=>{
  if(e.target.id==='profile'&&!shared){state.profile=e.target.value;persist();render();toast('Демо-профиль: '+profiles[state.profile].name)}
  if(e.target.id==='genre'){filters.genre=e.target.value;renderGrid()}
  if(e.target.id==='my-status')updateStatus(e.target.dataset.statusFor,e.target.value);
});
main.addEventListener('submit',e=>{
  e.preventDefault();
  if(e.target.id==='login-form'&&shared){
   const username=$('#username').value,password=$('#password').value;
   if(busy)return;busy=true;revision++;request('login',{username,password}).then(data=>{applyShared(data);document.querySelectorAll('nav,.profile').forEach(el=>el.hidden=false);render();toast('Вы вошли')}).catch(e=>{if($('#login-error'))$('#login-error').textContent=e.message;$('#password').value=''}).finally(()=>busy=false);return;
  }
  if(e.target.id==='comment-form'&&shared){const id=e.target.dataset.id,input=$('#comment-text'),spoiler=$('#comment-spoiler');if(!input.value.trim())return;remoteAction({type:'comment',film:id,text:input.value,spoiler:spoiler.checked},()=>{input.value='';spoiler.checked=false;renderComments(id);toast('Комментарий добавлен')});return}
  if(e.target.id==='wish-form'&&shared){const input=$('#wish-text');if(!input.value.trim())return;remoteAction({type:'wish',text:input.value},()=>{wishFilter='pending';renderWishlist();$('#wish-text').focus();toast('Пожелание в очереди')});return}
  if(e.target.id==='comment-form'){const input=$('#comment-text'), spoiler=$('#comment-spoiler');if(addComment(state,e.target.dataset.id,input.value,spoiler.checked)){persist();input.value='';spoiler.checked=false;renderComments(e.target.dataset.id);toast('Комментарий добавлен')}else toast('Напишите комментарий')}
  if(e.target.id==='wish-form'){if(addWish(state,$('#wish-text').value)){persist();wishFilter='pending';renderWishlist();$('#wish-text').focus();toast('Пожелание в очереди')}else toast('Введите название или ссылку')}
});
window.addEventListener('hashchange',()=>{render();window.scrollTo(0,0)});
window.addEventListener('storage',e=>{if(!shared&&e.key===key){const selected=state.profile;state=readState(localStorage);state.profile=selected;render();toast('Данные обновлены из другой вкладки')}});
modal.addEventListener('click',e=>{if(e.target===modal)dismissModal()});
lightbox.addEventListener('click',e=>{if(e.target===lightbox){lightbox.close();lastFocus?.focus?.()}});
document.addEventListener('error',e=>{if(e.target.tagName==='IMG')e.target.classList.add('image-error')},true);
async function boot(){
 try{
  const data=await fetchSession();
  if(data){applyShared(data);$('#demo-info').hidden=true;$('#footer-version').textContent='Версия 0.1 · Общий режим';if(!me){renderLogin();return}}
  render();
 }catch{main.innerHTML='<div class="panel"><h2>Сервис недоступен</h2><p class="hint">Не удалось подключиться к хранилищу. Обновите страницу позже.</p></div>'}
}
document.addEventListener('visibilitychange',()=>refreshShared());
setInterval(()=>{if(!document.activeElement?.matches('input,textarea,select')&&!modal.open&&!lightbox.open)refreshShared()},20000);
boot();
