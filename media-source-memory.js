// Device-local successful alternate selection, not an image download or a collection of viewing data.
// Exact source identity changes invalidate the entry; expiry lets the original recover.
export const MEDIA_SOURCE_KEY='watch-together-media-source-v1';
export const MEDIA_SOURCE_TTL=3*24*60*60*1000;
const LIMIT=256;
export function mediaSourceKey(kind,primary,alternatives){
 if(!primary?.url||!alternatives?.length)return '';
 const identify=r=>[r.url||'',r.large||'',r.uhd||'',r.caption||'',r.sourceLabel||'',r.sourceUrl||''];
 return JSON.stringify([kind,identify(primary),alternatives.map(identify)]);
}
export function createMediaSourceMemory(storage,now=()=>Date.now()){
 const read=()=>{
  try{
   const raw=JSON.parse(storage?.getItem(MEDIA_SOURCE_KEY)||'[]');
   if(!Array.isArray(raw))return new Map();
   return new Map(raw.filter(x=>Array.isArray(x)&&typeof x[0]==='string'&&Number.isInteger(x[1]?.index)&&x[1].index>=0&&Number.isFinite(x[1].expires)&&now()<x[1].expires&&x[1].expires<=now()+MEDIA_SOURCE_TTL).slice(-LIMIT));
  }catch{return new Map()}
 };
 const write=entries=>{try{storage?.setItem(MEDIA_SOURCE_KEY,JSON.stringify([...entries].slice(-LIMIT)))}catch{}};
 return {
  get(key,count){if(!key)return -1;const entry=read().get(key);return entry&&entry.index<count?entry.index:-1},
  remember(key,index){
   if(!key||!Number.isInteger(index)||index<0)return;
   const entries=read(),old=entries.get(key);
   // Do not renew a successful preference endlessly: periodically recheck the original.
   if(old?.index===index)return;
   entries.delete(key);entries.set(key,{index,expires:now()+MEDIA_SOURCE_TTL});write(entries);
  },
  forget(key,index){
   if(!key)return;
   const entries=read(),old=entries.get(key);
   if(old&&(index===undefined||old.index===index)){entries.delete(key);write(entries)}
  }
 };
}
