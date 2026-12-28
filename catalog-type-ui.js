import {getCatalogType,setCatalogType} from './model.js?v=0.5.45';
const options=[['all','Все типы'],['film','Фильмы'],['series','Сериалы и дорамы'],['show','Шоу']];
function mount(){
 const genre=document.getElementById('genre');
 if(!genre||!genre.closest('.filters')||document.getElementById('catalog-type'))return;
 const label=document.createElement('label');
 label.className='sr';label.htmlFor='catalog-type';label.textContent='Тип произведения';
 const select=document.createElement('select');select.id='catalog-type';select.setAttribute('aria-label','Тип произведения');
 for(const [value,text] of options){select.append(new Option(text,value))}
 select.value=getCatalogType();
 select.addEventListener('change',()=>{
   setCatalogType(select.value);
   const search=document.getElementById('search');
   if(search)search.dispatchEvent(new Event('input',{bubbles:true}));
 });
 const genreLabel=document.querySelector('label[for="genre"]');
 (genreLabel||genre).before(label,select);
}
const main=document.getElementById('main')||document.querySelector('main');
if(main){
 main.addEventListener('click',e=>{
   if(e.target.closest?.('[data-reset-filters]')){
     setCatalogType('all');
     const select=document.getElementById('catalog-type');
     if(select)select.value='all';
   }
 },true);
 new MutationObserver(mount).observe(main,{childList:true,subtree:true});mount();
}