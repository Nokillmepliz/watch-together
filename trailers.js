import {newTrailers} from './catalog-added.js?v=0.5.6';
// Official distribution channels. Each video returned a YouTube oEmbed iframe
// on 2026-12-22; actual playback may vary by region or change over time.
export const trailers = Object.freeze({
  ...newTrailers,
  '62357': 'MxeXECe2t-c', // Netflix K-Content
  '42756': 'eXMjTXL2Vks', // Netflix K-Content
  '75084': '5kk0dYa8Ccc', // CJ ENM Global
  '64111': 'UVYw3biOgyE', // Hulu
  '46260': 'xqIM2cenBAs', // Netflix K-Content
  '33840': 'f-Eaa3f3gDo', // Viki Global TV
  '62248': '50kLmhGpt1s', // Netflix K-Content
  '36183': 'EDGfWN36q5o', // CJ ENM Global
  '16150': '8AcNEVUzV4o', // Viki Global TV
  '67633': 'Gg2D8zrzlOA', // Netflix K-Content
  '7269': 'SbwK0W-qEFs', // tvN DRAMA
  '52656': 'S12-4mXCNj4', // Netflix K-Content
  '42529': 'zMWpcJ_n3_o', // CJ ENM Global
  '65502': 'tqVVrTvrI8U', // Netflix K-Content
  '45540': 'NeaHNQJ1kCo', // Netflix K-Content
  '9440': 'LVNFVj6j-ms', // tvN DRAMA
  '86298': 'XVHdaWBA9ug', // KBS Drama official teaser (oEmbed verified)
  '3525': 'fwT4JyxY5ok', // KBS WORLD TV, The Innocent Man (2012)
  '942190': 'VU1ah3RxIww', // CJ ENM official international trailer (2003)
  '9333713': '_Vyy45t6DFw', // KoreanFilmBiz KoBiz / KOFIC, Granny's Got Talent
  '58349': 'AuKnK3Sxf2E', // MBC Wild Idol, premiere teaser (2021)
  '55521': '1W7EIqjVtp8', // TV Tokyo, premiere episode promo (2021)
  '64922': 'HkQDtUJIQqQ' // Channel S, official first-season teaser (2022)
});
// Optional localized trailers are additional choices, not replacements.
export const russianTrailers = Object.freeze({
  '9586047': 't-aLb-zN660' // Со Бок / Первый клон — Вольга, Russian audio confirmed
});
export const trailerForFilm = (filmId, language='original') => (language==='ru'?russianTrailers:trailers)[filmId] || '';
export const trailerOptions = filmId => [
  {language:'original',label:'Трейлер',id:trailerForFilm(filmId)},
  {language:'ru',label:'Русский трейлер',id:trailerForFilm(filmId,'ru')}
].filter(t=>t.id);
export const trailerUrl = id => /^[A-Za-z0-9_-]{11}$/.test(id||'')?'https://www.youtube.com/watch?v='+id:'';
export const trailerEmbed = id => trailerUrl(id)?'https://www.youtube.com/embed/'+id+'?autoplay=1&playsinline=1&rel=0':'';

// Rights-holder or licensed-service pages, when a verified YouTube embed is unavailable.
// Language variants remain independent; none replaces an original trailer.
export const externalTrailers=Object.freeze({
  '18853': [
    {language:'original',url:'https://www.viki.com/videos/1159602v',provider:'Viki'},
    {language:'ru',url:'https://www.ivi.tv/watch/zolushka-i-chetyire-ryitsarya/trailers/99579?serieId=556895',provider:'Иви'}
  ],
  '29783': [{language:'original',url:'https://www.dailymotion.com/video/x677th9',provider:'Channel A · Dailymotion'}],
  '34166': [{language:'original',url:'https://www.le.com/ptv/vplay/21615592.html',provider:'LeTV'}]
});
export function externalTrailerOptions(film){
  const id=typeof film==='string'?film:film.id;
  const urls=[...(externalTrailers[id]||[])];
  if(typeof film==='object'&&film.trailerPage&&!urls.some(t=>t.language==='original'))urls.push({language:'original',url:film.trailerPage,provider:'Cine21'});
  return urls.filter(t=>!trailerForFilm(id,t.language)).map(t=>({...t,label:t.language==='ru'?'Русский трейлер':'Трейлер'}));
}
