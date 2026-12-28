import {matchingPartIds} from './series-parts.js?v=0.5.31';
export const profiles = {alex:{name:'Алекс',letter:'А'},friend:{name:'Друг',letter:'Д'}};
export const labels = {none:'Без отметки',want:'Хочу посмотреть',watching:'Смотрю',watched:'Просмотрено'};
export const key='watch-together-demo-v1';
export const isStatus = value => Object.hasOwn(labels,value);
export const isRating = value => Number.isInteger(value)&&value>=0&&value<=10;
export function createState(){
  return {version:1,profile:'alex',status:{alex:{'62357':'want','42756':'watched','64111':'want'},friend:{'62357':'watching','42756':'want','33840':'watched'}},ratings:{alex:{},friend:{}},comments:[
    {id:'demo-a',film:'62357',user:'friend',text:'Мне нравится, что здесь не только про судебные дела. Хочу досмотреть!',time:'2026-12-20T14:00:00Z',spoiler:false},
    {id:'demo-b',film:'42756',user:'alex',text:'Прекрасный вариант на длинные зимние вечера.',time:'2026-12-21T17:00:00Z',spoiler:false}
  ], wishes:[{id:'demo-w',user:'friend',text:'Хочу посмотреть «Алхимию душ». Добавьте, пожалуйста, информацию о дораме.',time:'2026-12-21T17:00:00Z',state:'pending'}]};
}
export function normalizeState(raw){
  if(!raw||raw.version!==1||!Object.hasOwn(profiles,raw.profile)||!raw.status||!Array.isArray(raw.comments)||!Array.isArray(raw.wishes))return createState();
  const status={};for(const p of Object.keys(profiles)){status[p]={};for(const [id,value] of Object.entries(raw.status[p]||{}))if(isStatus(value)&&value!=='none'&&/^\d+$/.test(id))status[p][id]=value}
  const ratings={};for(const p of Object.keys(profiles)){ratings[p]={};for(const [id,value] of Object.entries(raw.ratings?.[p]||{}))if(isRating(value)&&value>0&&/^\d+$/.test(id))ratings[p][id]=value}
  return {version:1,profile:raw.profile,status,ratings,comments:raw.comments.filter(c=>c&&typeof c.id==='string'&&typeof c.film==='string'&&Object.hasOwn(profiles,c.user)&&typeof c.text==='string'&&typeof c.time==='string').map(c=>({...c,spoiler:!!c.spoiler})),wishes:raw.wishes.filter(w=>w&&typeof w.id==='string'&&Object.hasOwn(profiles,w.user)&&typeof w.text==='string'&&typeof w.time==='string'&&['pending','done'].includes(w.state))};
}
export function readState(storage){try{return normalizeState(JSON.parse(storage.getItem(key)))}catch{return createState()}}
export function saveState(storage,state){try{storage.setItem(key,JSON.stringify(state));return true}catch{return false}}
export function setStatus(state,film,status){if(!isStatus(status))return false;if(status==='none')delete state.status[state.profile][film];else state.status[state.profile][film]=status;return true}
export const getStatus=(state,film,profile=state.profile)=>state.status[profile]?.[film]||'none';
export const getRating=(state,film,profile=state.profile)=>{const value=state.ratings?.[profile]?.[film];return isRating(value)?value:0};
// Aggregate only current participants' real scores; zero is an absent vote.
export function averageRating(state,film){
  const values=Object.keys(profiles).map(p=>getRating(state,film,p)).filter(value=>value>0);
  return {count:values.length,average:values.length?values.reduce((sum,n)=>sum+n,0)/values.length:null};
}
export function ratingLabel(count){return count%10===1&&count%100!==11?'оценка':count%10>=2&&count%10<=4&&!(count%100>=12&&count%100<=14)?'оценки':'оценок'}
export const formatAverageRating=n=>Number.isFinite(n)?n.toLocaleString('ru-RU',{maximumFractionDigits:1}):'';
export function setRating(state,film,rating){if(!isRating(rating)||typeof film!=='string'||!/^\d+$/.test(film)||!Object.hasOwn(profiles,state.profile))return false;state.ratings??={};state.ratings[state.profile]??={};if(rating===0)delete state.ratings[state.profile][film];else state.ratings[state.profile][film]=rating;return true}
export const cleanText=(text,max=2000)=>typeof text==='string'?text.trim().slice(0,max):'';
export function addComment(state,film,text,spoiler=false,id=crypto.randomUUID(),time=new Date().toISOString()){
  text=cleanText(text,1500);if(!text)return false;
  state.comments.push({id,film,user:state.profile,text,time,spoiler:!!spoiler});return true;
}
export function addWish(state,text,id=crypto.randomUUID(),time=new Date().toISOString(),category='film'){
  text=cleanText(text);if(!text)return false;state.wishes.unshift({id,user:state.profile,text,time,state:'pending',...(category==='feedback'?{category:'feedback'}:{})});return true;
}
export function removeOwn(state,collection,id){if(!['comments','wishes'].includes(collection))return false;let i=state[collection].findIndex(x=>x.id===id&&x.user===state.profile);if(i===-1)return false;state[collection].splice(i,1);return true}
export const catalogTypes=Object.freeze(['all','film','series','show']);
let activeCatalogType='all';
export const getCatalogType=()=>activeCatalogType;
export function setCatalogType(type){activeCatalogType=catalogTypes.includes(type)?type:'all';return activeCatalogType}
export function matchesCatalogType(film,type){
  if(type==='film')return film.type==='Фильм';
  if(type==='series')return film.type==='Сериал'||film.type==='Дорама';
  if(type==='show')return film.type==='Шоу';
  return true;
}
export function filterCatalog(catalog,state,{query='',status='all',genre='all',sort='default',type=activeCatalogType}={}){
  const normalize=text=>text.toLowerCase().replaceAll('ё','е');
  const words=normalize(query).trim().split(/\s+/).filter(Boolean);
  const partMatches=matchingPartIds(catalog,query);
  const phrase=words.some(w=>w.length===1)?words.join(' '):'';
  const result=catalog.filter(f=>{
    if(!matchesCatalogType(f,type))return false;
    if(partMatches.size&&!partMatches.has(f.id))return false;
    if(words.length&&!partMatches.size){
      const tags=[f.year,f.country,f.type,...f.genres].map(v=>normalize(String(v)));
      const meta=normalize([f.title,f.original,...tags].join(' '));
      const matchesTitle=phrase?meta.includes(phrase):words.every(w=>meta.includes(w));
      if(!matchesTitle){
        // Keep a person's name together. Only whole tags (e.g. a year) can
        // qualify a cast search; «Ра» in «дорама» is not part of «Чан На Ра».
        const nameQuery=words.filter(w=>!tags.includes(w)).join(' ');
        const matches=name=>normalize(name).includes(nameQuery);
        if(!nameQuery||(!f.cast.some(matches)&&!f.castAliases?.some(matches)))return false;
      }
    }
    const current=getStatus(state,f.id);
    return (status==='all'||(status==='unwatched'?current!=='watched':current===status))&&(genre==='all'||f.genres.includes(genre));
  });
  if(status==='unwatched'){
    const priority={watching:0,want:1,none:2};
    result.sort((a,b)=>(priority[getStatus(state,a.id)]??2)-(priority[getStatus(state,b.id)]??2));
  }
  if(sort==='rating-desc'||sort==='rating-asc'){
    const direction=sort==='rating-asc'?1:-1;
    const ratings=new Map(result.map(f=>[f.id,averageRating(state,f.id)]));
    // Unrated titles always stay last; ties keep the existing ordering.
    result.sort((a,b)=>{const x=ratings.get(a.id),y=ratings.get(b.id);return x.count&&y.count?direction*(x.average-y.average):Number(!!y.count)-Number(!!x.count)});
  }
  return result;
}
export const wishCategoryOf=w=>w?.category==='feedback'?'feedback':'film';
export function pendingText(state,category='film'){return state.wishes.filter(w=>w.state==='pending'&&wishCategoryOf(w)===category).map(w=>profiles[w.user].name+': '+w.text+(category==='film'?(w.followups||[]).map(m=>'\nДополнение ('+(profiles[m.user]?.name||'Участник')+'): '+m.text).join(''):'')).join('\n\n')}
export function safeUrl(s){try{const u=new URL(s);return u.protocol==='https:'?u.href:null}catch{return null}}

// The watchlist takes priority; watched titles never fill spare slots.
// Shuffle once per page visit; status changes can reselect from this stable order.
export function shuffleCatalog(catalog,random=Math.random){
 const result=[...catalog];
 for(let i=result.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[result[i],result[j]]=[result[j],result[i]]}
 return result;
}
export function featuredCatalog(catalog,state,limit=5){
  const want=catalog.filter(f=>getStatus(state,f.id)==='want');
  const other=catalog.filter(f=>!['want','watched'].includes(getStatus(state,f.id)));
  return [...want,...other].slice(0,Math.max(0,limit));
}

export function formatCommentTime(t){const d=new Date(t);return Number.isFinite(d.getTime())?d.toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}):''}

// Square source rectangle for circular avatar preview; all movement stays inside the source.
export function avatarCropRect(width,height,zoom=1,cx=.5,cy=.5){
 const z=Math.min(3,Math.max(1,Number(zoom)||1)),size=Math.min(width,height)/z;
 const x=Math.max(0,Math.min(width-size,(Number.isFinite(cx)?cx:.5)*width-size/2));
 const y=Math.max(0,Math.min(height-size,(Number.isFinite(cy)?cy:.5)*height-size/2));
 return {x,y,size,cx:(x+size/2)/width,cy:(y+size/2)/height,zoom:z};
}
export function moveAvatarCrop(width,height,crop,dx,dy,previewSize){
 const current=avatarCropRect(width,height,crop.zoom,crop.cx,crop.cy);
 return avatarCropRect(width,height,current.zoom,current.cx-dx*current.size/(width*previewSize),current.cy-dy*current.size/(height*previewSize));
}

// Migration baseline: preserve the first new completion at 14:27 UTC on
// 25 December 2026, without resurfacing historical finished wishes. Since
// then every actual new completion lifecycle is independently readable.
export const WISH_COMPLETION_NOTIFY_SINCE=Date.parse('2026-12-25T14:27:00Z');
// Real shared events only. No comment text is exposed in the notification payload.
// A new free-form follow-up starts a new round. Prior clarifications remain
// visible as history, but their old unanswered prompt must not notify again.
export function activeWishQuestion(w){
 const q=w.clarifications?.at(-1);return q&&q.id!==w.followups?.at(-1)?.afterQuestion?q:null;
}
export function unreadNotifications(state){
 const read=new Set(Array.isArray(state.notificationReads)?state.notificationReads:[]);
 const wishes=state.wishes.flatMap(w=>{
  const q=activeWishQuestion(w);
  return w.user===state.profile&&w.state==='pending'&&q&&!(q.replies?.length)?[{kind:'wish',id:w.id,question:q.id,time:q.time,candidate:q.candidate||''}]:[];
 });
 const completed=state.wishes.flatMap(w=>{
  const c=w.completion;
  return w.user===state.profile&&wishCategoryOf(w)==='film'&&w.state==='done'&&w.result&&c&&typeof c.id==='string'&&Date.parse(c.time)>=WISH_COMPLETION_NOTIFY_SINCE&&!read.has(c.id)?[{kind:'wish-done',id:c.id,ticket:w.id,time:c.time}]:[];
 });
 const feedback=state.wishes.flatMap(w=>w.category==='feedback'&&w.user===state.profile?(w.messages||[]).filter(m=>m.author==='assistant'&&!read.has(m.id)).map(m=>({kind:'feedback',id:m.id,ticket:w.id,time:m.time,status:m.status})):[]);
 const comments=state.comments.filter(c=>c.user!==state.profile&&!read.has(c.id)).map(c=>({kind:'comment',id:c.id,film:c.film,user:c.user,time:c.time}));
 return [...wishes,...completed,...feedback,...comments].sort((a,b)=>Date.parse(b.time)-Date.parse(a.time));
}
