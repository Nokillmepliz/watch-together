// Detail headers with local default art should not stay blank when an optional remote source stalls.
export function observeDetailHeaderFallback({document:doc=globalThis.document,now=()=>performance.now(),matches=q=>globalThis.matchMedia(q).matches,timeout=8000}={}){
 const pending=new WeakMap();
 const localBase=(image)=>{try {const base=new URL(doc.baseURI),url=new URL(image.getAttribute('src')||'',base);return url.origin===base.origin&&url.pathname.startsWith(new URL('./assets/',base).pathname)?url:null}catch{return null}};
 return function check(){
  if(doc.hidden)return;
  for(const image of doc.querySelectorAll('.detail-hero picture > img.hero-art:not([data-media-kind])')){
   const base=localBase(image);if(!base){pending.delete(image);continue}
   const sources=[...image.parentElement.querySelectorAll('source[srcset]')];
   const selected=sources.find(s=>!s.media||matches(s.media));
   if(!selected){pending.delete(image);continue}
   let chosen;try{chosen=new URL(selected.getAttribute('srcset'),doc.baseURI)}catch{pending.delete(image);continue}
   if(chosen.origin===base.origin||image.complete){pending.delete(image);continue}
   const old=pending.get(image),t=now();
   if(!old||old.url!==chosen.href){pending.set(image,{url:chosen.href,since:t});continue}
   if(t-old.since<timeout)continue;
   pending.delete(image);
   for(const source of sources)source.removeAttribute('srcset');
   image.removeAttribute('srcset');
   image.dataset.headerLocalFallback='stall';
  }
 };
}
if(typeof document!=='undefined')setInterval(observeDetailHeaderFallback(),1000);
