import {watchLinks as existing} from './watch-links.js?v=0.5.14';
import {newWatchLinks} from './catalog-added.js?v=0.5.118';

// Public viewing options only. Members' bookmarks are loaded directly from their Google Sheet.
export const watchLinks={...existing,...newWatchLinks};
watchLinks["93860"]=[{label:"Иви",url:"https://www.ivi.tv/watch/moj-ii-partner-strannaya-lyubov",note:"Официальная карточка; воспроизведение и доступность в России не подтверждены.",playable:false},{label:"Netflix",url:"https://www.netflix.com/kr/title/83112616",note:"Корейская карточка; доступ в России и русский звук не подтверждены.",playable:false}];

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

addWatchPage('71197', 'Okko', 'https://okko.tv/serial/mei-gui-gu-shi', 'Официальная страница просмотра с кнопкой «Смотреть» и подписками; в регионе проверки недоступна. Язык и воспроизведение в России нужно проверить.');
addWatchPage('71197', 'WeTV', 'https://wetv.vip/en/play/6e50vxglt6hfegq', 'Официальная страница всех 38 серий, 1–2 серии без VIP; английские субтитры, другие серии VIP. Доступ и русский язык зависят от региона.');
addWatchPage('71197', 'Viki', 'https://www.viki.com/tv/40351c-the-tale-of-rose', 'Официальная страница 38 серий с английскими субтитрами; доступность в России и русский язык не подтверждены.');

addWatchPage('91455', 'Prime Video', 'https://www.primevideo.com/detail/0JRZLO4QTYXGBBQWGCQ0LF4W5H', 'Официальная страница 12 серий, доступ по подписке; русская дорожка не указана. Доступность в России не подтверждена.');
watchLinks['91455'].push({label:'Netflix',url:'https://www.netflix.com/kr/title/83373836',note:'Официальная карточка корейского выпуска; в регионе проверки недоступно. Воспроизведение и русский язык не подтверждены.',playable:false});

addWatchPage('86342', 'Movix', 'https://movix.ru/series/dorogoj-iks-2025-11367762?page=1', 'Официальная страница просмотра через подписку Иви с кнопкой «Смотреть». Русский звук указан в каталоге Иви; воспроизведение и доступность в регионе требуют проверки.');
addWatchPage('86342', 'Viki', 'https://www.viki.com/tv/41238c-dear-x', 'Официальная страница 12 серий с Viki Pass и английскими субтитрами; доступность в России и русский язык не подтверждены.');

addWatchPage('46570', 'Netflix', 'https://www.netflix.com/title/81061734', 'Официальная страница всех трёх сезонов Netflix. Требуется подписка; доступ в России и русский звук не подтверждены.');

addWatchPage('18630', 'Viki', 'https://www.viki.com/tv/40923c-moon-lovers-scarlet-heart-ryeo', 'Официальная страница 20 серий с Viki Pass и английскими субтитрами; доступность в России и русский язык не подтверждены.');
addWatchPage('18630', 'SBS', 'https://programs.sbs.co.kr/drama/scarletheart/vods/52264', 'Официальная корейская страница всех серий, вещатель указывает бесплатные VOD; русский язык и доступ за пределами Кореи не подтверждены.');
watchLinks['18630'].push({label:'Wink',url:'https://wink.ru/series/aloe-serdtse-year-2016',note:'В каталоге указано, что сериал пока недоступен.',playable:false});

addWatchPage('91309', 'Netflix', 'https://www.netflix.com/title/82682379', 'Официальная страница первого сезона Netflix. Требуется подписка; доступ в России и русский звук не подтверждены.');
addWatchPage('91309', 'SBS', 'https://programs.sbs.co.kr/drama/doctorx/vods/88585', 'Официальная страница 12 серий SBS. Доступ зависит от региона и подписки; русский язык не подтверждён.');
addWatchPage('64231', 'Netflix', 'https://www.netflix.com/title/81649877', 'Официальная страница всех 16 серий Netflix. Требуется подписка; доступ в России и русский звук не подтверждены.');

export function confirmedWatchLinks(id){return (watchLinks[id]||[]).filter(x=>x.playable===true)}
