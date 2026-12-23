import {newTrailers} from './catalog-added.js?v=0.5.8';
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
  '62248': 'i6lLHZckm0k', // Алхимия душ
  '9440': '4392pG8S0r8', // Сигнал
  '50036': 'cS4CdZDw9cM', // Алиса в Пограничье
  '3350': 'Hzc8VeIHzgw', // Хилер
  '49996': 'yxq917AOtoM', // Сказание о кумихо
  '9435366': 'N3kG2Mk8F4k', // Подставной город
  '71818': 'dhV86g3mvYs', // Узник красоты
  '80054': '5PL-pRzhAvc', // Цена признания
  '89805': 'hDj4HT_LFx8', // Искусство Сары
  '9586047': 't-aLb-zN660' // Со Бок / Первый клон — Вольга, Russian audio confirmed
});
export const trailerForFilm = (filmId, language='original') => (language==='ru'?russianTrailers:trailers)[filmId] || '';
export const trailerOptions = filmId => [
  {language:'original',label:'Трейлер',id:trailerForFilm(filmId)},
  {language:'ru',label:filmId==='49996'?'Русский тизер':'Русский трейлер',id:trailerForFilm(filmId,'ru')}
].filter(t=>t.id);
export const trailerUrl = id => /^[A-Za-z0-9_-]{11}$/.test(id||'')?'https://www.youtube.com/watch?v='+id:'';
export const trailerEmbed = id => trailerUrl(id)?'https://www.youtube.com/embed/'+id+'?autoplay=1&playsinline=1&rel=0':'';

// Rights-holder or licensed-service pages, when a verified YouTube embed is unavailable.
// Language variants remain independent; none replaces an original trailer.
const iviTrailer=(path,season)=>({
  language:'ru',provider:'Иви',url:'https://www.ivi.tv/watch/'+path,
  label:season?'Русский трейлер · сезон '+season:'Русский трейлер'
});
export const externalTrailers=Object.freeze({
  '9426': [{language:'ru',provider:'Кинопоиск',url:'https://hd.kinopoisk.ru/film/45f3d287a7a46ab68be50c7ae501a710',label:'Русский трейлер · Кинопоиск'}], // Потомки солнца: русский ролик в плеере HD Кинопоиска; запускается кнопкой «Трейлер» на странице
  // Verified provider materials in Russian; playback may vary by region.
  '33840': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/moj-mister/trailers/55014",label:"Русский фрагмент"}],
  '36183': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/chto-sluchilos-s-sekretarem-kim/trailers/55105?serieId=443043",label:"Русский фрагмент"}],
  '7269': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/vernutsya-v-1988/trailers/55101",label:"Русский фрагмент"}],
  '42529': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/otel-del-luna/trailers/52910?serieId=438901",label:"Русский фрагмент"}],
  '50469': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/penthaus/trailers/54115?serieId=500386",label:"Русский фрагмент"}],
  '51568': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/koroleva-chhorin/trailers/54412",label:"Русский трейлер"}],
  '18628': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/legenda-sinego-morya/trailers/30765",label:"Русский фрагмент"}],
  '14844': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/lyubov-v-lunnom-svetelunnyij-svet-narisovannyij-oblakami/trailers/55131",label:"Русский фрагмент"}],
  '54146': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/razrushenie-k-vashim-uslugam/trailers/55088",label:"Русский фрагмент"}],
  '34433': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/smeh-v-vajkiki/trailers/55083?serieId=479233",label:"Русский фрагмент"}],
  '55452': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/dyavolskij-sudia/trailers/53359?serieId=494457",label:"Русский фрагмент"}],
  '40402': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/tan-edinstvennaya-lyubov-poslednyaya-missiya-angela-lyubov/trailers/55099?serieId=465316",label:"Русский фрагмент"}],
  '52346': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/moj-sosed-kumiho/trailers/55216?serieId=513265",label:"Русский фрагмент"}],
  '37455': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/30-no-17/trailers/55117?serieId=450283",label:"Русский фрагмент"}],
  '58876': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/plohoj-i-sumasshedshij/trailers/55012?serieId=513136",label:"Русский фрагмент"}],
  '60970': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/padayuschaya-zvezda-2022/trailers/55103?serieId=502781",label:"Русский фрагмент"}],
  '42120': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/doktor-yo-han--vrach-yo-han/trailers/55129?serieId=499291",label:"Русский фрагмент"}],
  '31843': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/nasha-pervaya-zhizn/trailers/55087?serieId=479255",label:"Русский фрагмент"}],
  '38468': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/vnutrennyaya-krasota/trailers/55098?serieId=473830",label:"Русский фрагмент"}],
  '56089': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/chernoe-solntse/trailers/53032",label:"Русский фрагмент"}],
  '36718': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/priberis-poluchshe/trailers/53529?serieId=496182",label:"Русский фрагмент"}],
  '61812': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/eva-/trailers/54229?serieId=502773",label:"Русский фрагмент"}],
  '45541': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/igra-obratnyij-otschet/trailers/81100",label:"Русский фрагмент"}],
  '58028': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/schaste/trailers/53690",label:"Русский фрагмент"}],
  '38716': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/bojfrend/trailers/55133",label:"Русский фрагмент"}],
  '46325': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/memorist/trailers/55116",label:"Русский фрагмент"}],
  '65508': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/reklamnoe-agentstvo/trailers/58960",label:"Русский фрагмент"}],
  '68335': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/bitva-za-schaste/trailers/65760",label:"Русский фрагмент"}],
  '15495': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/ya-tebya-slyishu/trailers/55124",label:"Русский фрагмент"}],
  '26157': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/podozritelnyij-partner/trailers/55115",label:"Русский фрагмент"}],
  '32213': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/dva-sapoga-para/trailers/81091",label:"Русский фрагмент"}],
  '84279': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/akula-burya/trailers/130474",label:"Русский фрагмент"}],
  '2826': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/tajna/trailers/55094",label:"Русский фрагмент"}],
  '42966': [{language:'ru',provider:"Кинопоиск",url:"https://www.kinopoisk.ru/film/1278808/video/172282/",label:"Русский тизер"}],
  '16150': [{language:'ru',provider:'Иви',url:'https://www.ivi.tv/watch/goblin-tokkebi/trailers/34001?serieId=61721',label:'Русский фрагмент'}], // Токкэби: фрагмент 1:29, не трейлер
  '75084': [iviTrailer('hvataj-son-dzhe-i-begi/trailers/69610')], // Хватай Сон Джэ и беги
  '3704': [iviTrailer('chelovek-so-zvezdyi/trailers/98325')], // Человек со звезды
  '47199': [iviTrailer('myi-vse-mertvyi/trailers/52373')], // Мы все мертвы
  '52959': [iviTrailer('myish/trailers/54399')], // Мышь
  '8634': [iviTrailer('o-moya-venera/trailers/26304')], // О, моя Венера
  '40400': [iviTrailer('ubej/trailers/99967')], // Убей
  '64033': [iviTrailer('slabyij-geroj/trailers/70716')], // Слабый герой
  '66734': [iviTrailer('shkola-front/trailers/60735')], // Обязанности после школы
  '59985': [iviTrailer('nachalo/trailers/54674')], // Начало
  '68117': [iviTrailer('vyigodnaya-afera/trailers/65810')], // Выгодная афера
  '71229': [iviTrailer('sovpadenie-li-eto/trailers/76363')], // Совпадение ли это?
  '78878': [iviTrailer('dear-hyeri/trailers/81512')], // Моей Хэри
  '61131': [iviTrailer('pod-kozhej-lie-zui-tu-jian/trailers/61086')], // Под кожей
  '81891': [iviTrailer('etot-paren-chernyij-ognennyij-drakon/trailers/98522')], // Этот парень — чёрный огненный дракон
  '9801604': [iviTrailer('498023/trailers/53840')], // Акула: Начало
  '56626': [iviTrailer('kletki-yu-mi/trailers/55132', 2), iviTrailer('kletki-yu-mi/trailers/143933', 3)], // Клетки Юми
  '71608': [iviTrailer('puteshestvie-k-lyubvi/trailers/99937')], // Путешествие к любви
  '75761': [iviTrailer('son-vo-sne/trailers/122833')], // Сон во сне
  '74786': [iviTrailer('dvojnik-2024/trailers/137791')], // Двойник
  '68562': [iviTrailer('mezhdunarodnaya-starshaya-shkola-chhondam/trailers/65869')], // Международная старшая школа Чхондам
  '89709': [iviTrailer('tsvetok-smerti/trailers/142088')], // Кровавый цветок
  '78050': [iviTrailer('horoshij-partner/trailers/123992')], // Хороший партнёр
  '52863': [iviTrailer('monstr-goemul/trailers/52335')], // Монстр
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
  return urls.filter(t=>!trailerForFilm(id,t.language)).map(t=>({...t,label:t.label||(t.language==='ru'?'Русский трейлер':'Трейлер')}));
}
