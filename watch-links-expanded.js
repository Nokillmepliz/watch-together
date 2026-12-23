import {watchLinks as existing} from './watch-links.js?v=0.5.14';
import {newWatchLinks} from './catalog-added.js?v=0.5.8';

// Public viewing options only. Members' bookmarks are loaded directly from their Google Sheet.
export const watchLinks={...existing,...newWatchLinks};

function addWatchPage(id, label, url, note, season) {
  const page = {label, url, note, playable:true};
  if (season) page.season = season;
  watchLinks[id] = [...watchLinks[id], page];
}
addWatchPage('91057001', 'PREMIER', 'https://premier.one/show/naslednik-2023', 'Фильм вышел под названием «Наследник» (2023). Нужна подписка.');
addWatchPage('91057001', 'viju', 'https://viju.ru/movies/naslednik/', 'Ищите фильм под названием «Наследник» (2023). Доступ по подписке.');
addWatchPage('42966', 'Netflix', 'https://www.netflix.com/title/80232398', 'Нужна подписка Netflix. Доступ и языки зависят от страны.');
addWatchPage('75589', 'WeTV', 'https://wetv.vip/en/play/1ijyvjw08wkemg5-Filter/g4100iwyu4n-EP01%3A%20Filter', 'Первая серия на WeTV с английскими субтитрами. Доступ зависит от региона.');

export function confirmedWatchLinks(id){return (watchLinks[id]||[]).filter(x=>x.playable===true)}
