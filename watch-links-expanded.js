import {watchLinks as existing} from './watch-links.js?v=0.5.14';
import {newWatchLinks} from './catalog-added.js?v=0.5.28';

// Public viewing options only. Members' bookmarks are loaded directly from their Google Sheet.
export const watchLinks={...existing,...newWatchLinks};

function addWatchPage(id, label, url, note, season) {
  const page = {label, url, note, playable:true};
  if (season) page.season = season;
  watchLinks[id] = [...(watchLinks[id]||[]), page];
}
addWatchPage('91057001', 'PREMIER', 'https://premier.one/show/naslednik-2023', 'Фильм вышел под названием «Наследник» (2023). Нужна подписка.');
addWatchPage('91057001', 'viju', 'https://viju.ru/movies/naslednik/', 'Ищите фильм под названием «Наследник» (2023). Доступ по подписке.');
addWatchPage('42966', 'Netflix', 'https://www.netflix.com/title/80232398', 'Нужна подписка Netflix. Доступ и языки зависят от страны.');
addWatchPage('75589', 'WeTV', 'https://wetv.vip/en/play/1ijyvjw08wkemg5-Filter/g4100iwyu4n-EP01%3A%20Filter', 'Первая серия на WeTV с английскими субтитрами. Доступ зависит от региона.');

addWatchPage('89784', 'Netflix', 'https://www.netflix.com/title/82682338', 'Официальный выпуск Netflix. Доступ в России и русский звук не подтверждены.');
addWatchPage('89480', 'Viki', 'https://www.viki.com/tv/41274c-positively-yours', 'Официальная страница просмотра Viki. Доступ и языки зависят от региона.');

addWatchPage('206764', 'Viki', 'https://www.viki.com/tv/41620c-good-partner-2', 'Официальная страница второго сезона; есть английские субтитры, часть серий — Viki Pass. Русские субтитры и доступ в России не подтверждены.', 2);

addWatchPage('9615173', 'Wink', 'https://wink.ru/movies/eksperiment-vedma-year-2022', 'Официальная страница просмотра; в каталоге отмечен бесплатный просмотр, доступ зависит от региона. Версия 132 мин.');
addWatchPage('9615173', 'KION', 'https://kion.ru/film/eksperiment-vedma', 'Официальная страница просмотра; русская дорожка, версия 132 мин. Доступ зависит от региона.');

export function confirmedWatchLinks(id){return (watchLinks[id]||[]).filter(x=>x.playable===true)}
