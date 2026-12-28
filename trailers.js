import {newTrailers} from './catalog-added.js?v=0.5.118';
// Official distribution channels. Each video returned a YouTube oEmbed iframe
// on 2026-12-22; actual playback may vary by region or change over time.
export const trailers = Object.freeze({
  ...newTrailers,
  '91309': 'v6KNnhkLnnY', // Netflix K-Content original official trailer, English subtitles; oEmbed verified
  '64231': 'M0roNIisQ5w', // Netflix K-Content original trailer, English subtitles; oEmbed verified
  '18630': 'FDmU_lRxmH8', // SBS official second teaser; oEmbed verified
  '46570': '7rI56NmD33Y', // Netflix official S1 trailer, oEmbed verified
  '86342': '62WcqUVFxS8', // CJ ENM Global official original trailer; oEmbed verified
  '71197': '-K1_LdBISgE', // Tencent Video / WeTV official original trailer; oEmbed verified
  '9615173': '0zjDQe4LnAA', // It's NEW official Korean main trailer; oEmbed verified
  '206764': 'BafpvTJJOIk', // Viki Global TV, official season 2 trailer (oEmbed verified)
  '89784': 'k5IDEniQNEk', // Netflix K-Content, official trailer
  '89480': 'vzKMSVmNn_Y', // Channel A, original teaser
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
  '18630': 'kS68nmdtei8', // Алые сердца: Корё — фанатский монтаж с русскими титрами
  '91455': 'ZUb9m3PfqQg', // С девяти до шести — Pantsu Voice
  '206764': 'jquD7Oby9OE', // Хороший партнёр 2 — Peterz Drama, русская аудиодорожка YouTube
  '62357': '1ataEyI_FsA', // Необычный адвокат У Ён У — русские субтитры в кадре
  '42756': '9lxrO5J1bEM', // Аварийная посадка любви — второй тизер, озвучка STEPonee
  '89784': 'POIVlTpwIGE', // Film Kyrgyzstan Distributor INS
  '89480': 'bNq6AL_aQnI', // Дорамная вечеринка, короткий анонс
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
const localizedLabels = {
  '18630':'Фан-трейлер с русскими титрами',
  '206764':'Трейлер · русский автодубляж',
  '62357':'Трейлер с русскими субтитрами',
  '42756':'Русский тизер',
  '49996':'Русский тизер',
  '89784':'Трейлер с русскими титрами',
  '89480':'Русский анонс'
};
const russianClips = {'89480':'Rk8xe8I_HZY'}; // Дорама Стар
export const trailerOptions = filmId => [
  {language:'original',label:['89480','18630'].includes(filmId)?'Тизер':'Трейлер',id:trailerForFilm(filmId)},
  {language:'ru',label:localizedLabels[filmId]||'Русский трейлер',id:trailerForFilm(filmId,'ru')},
  {language:'ru',label:'Русский фрагмент',id:russianClips[filmId]}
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
  "80048": [{language:"original",provider:"YouTube · Netflix Korea",url:"https://www.youtube.com/watch?v=4U9GOFSHK90",label:"Оригинальный трейлер"}],
  "93860": [{language:"original",provider:"SBS",url:"https://programs.sbs.co.kr/programTemplate/amp/vod/myaipartner/OC481125405",label:"Оригинальный тизер"},{language:"ru",provider:"Иви",url:"https://www.ivi.tv/watch/moj-ii-partner-strannaya-lyubov/trailers",label:"Русский трейлер · страница Иви (воспроизведение не подтверждено)"}],
  '75589': [{language:'ru',provider:'Telegram',url:'https://t.me/dorama_chinese/73',label:'Трейлер с русскими субтитрами'}], // Фильтр (2025), второй ролик в подборке — FSG Last Snow
 '46570': [{language:'ru',provider:'Кинопоиск',url:'https://www.kinopoisk.ru/film/1331277/video/171144/',label:'Трейлер · сезон 1 · русские субтитры'}], // exact Kinopoisk listing
  '86342': [{language:'ru',provider:'Кинопоиск',url:'https://www.kinopoisk.ru/film/6099833/video/208323/',label:'Русский тизер-трейлер · Кинопоиск'}], // Russian 1:05 teaser uploaded by Kinopoisk, dated 11.11.2025
  '91455': [{language:'original',provider:'YouTube · SBS Catch',url:'https://www.youtube.com/watch?v=659jQXJUZnc',label:'Оригинальный тизер'}], // Official SBS Catch; search metadata verified, playback/embed unavailable in test region
  '71197': [{language:'ru',provider:'Кинопоиск',url:'https://www.kinopoisk.ru/film/5699552/video/198332/',label:'Русский трейлер · Кинопоиск'}], // Russian trailer confirmed in the exact series catalogue; regional playback not verified
  '9615173': [{language:'ru',provider:'Кинопоиск',url:'https://www.kinopoisk.ru/film/1278912/video/184469/',label:'Русский трейлер · Кинопоиск'}], // dubbed trailer in exact provider catalogue; playback may depend on region
  '66960': [{language:'unverified',provider:'Кинопоиск',url:'https://hd.kinopoisk.ru/film/f22da065a2ba4221920279741473d87a',label:'Трейлер · Кинопоиск'}],
  '9437109': [{language:'unverified',provider:'Кинопоиск',url:'https://hd.kinopoisk.ru/film/ebe531bf21194247b838a8dbfb59d4fd',label:'Трейлер · Кинопоиск'}],
  '49996': [{language:'unverified',provider:'Кинопоиск',url:'https://hd.kinopoisk.ru/film/440eded2f0744ea9bf992c5ebc91f76a',label:'Трейлер · Кинопоиск'}],
  '9492008': [{language:'unverified',provider:'Кинопоиск',url:'https://hd.kinopoisk.ru/film/48caa6f7067b300681ec05ca76264787',label:'Трейлер · Кинопоиск'}],
  '7139': [{language:'unverified',provider:'Кинопоиск',url:'https://hd.kinopoisk.ru/film/49f976912d639418b3f22e774c2ab73b',label:'Трейлер · Кинопоиск'}],
  '4913': [{language:'unverified',provider:'Кинопоиск',url:'https://hd.kinopoisk.ru/film/4fa40167f6e4f4b08ba9ba556339a782',label:'Трейлер · Кинопоиск'}],
  '9426': [{language:'ru',provider:'Кинопоиск',url:'https://hd.kinopoisk.ru/film/45f3d287a7a46ab68be50c7ae501a710',label:'Русский трейлер · Кинопоиск'}], // Потомки солнца: русский ролик в плеере HD Кинопоиска; запускается кнопкой «Трейлер» на странице
  // Verified provider materials in Russian; playback may vary by region.
  '33840': [{language:'unverified',provider:'Кинопоиск',url:'https://hd.kinopoisk.ru/film/43312e4bb2f646a9a9c58f41da44a15a',label:'Трейлер · Кинопоиск'}, {language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/moj-mister/trailers/55014",label:"Русский фрагмент"}],
  '36183': [{language:'unverified',provider:'Кинопоиск',url:'https://hd.kinopoisk.ru/film/4905ddf8d582025d82b21435f101729c',label:'Трейлер · Кинопоиск'}, {language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/chto-sluchilos-s-sekretarem-kim/trailers/55105?serieId=443043",label:"Русский фрагмент"}],
  '7269': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/vernutsya-v-1988/trailers/55101",label:"Русский фрагмент"}],
  '42529': [{language:'unverified',provider:'Кинопоиск',url:'https://hd.kinopoisk.ru/film/486f23a90659d67d95f29ea7d73e0ab9',label:'Трейлер · Кинопоиск'}, {language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/otel-del-luna/trailers/52910?serieId=438901",label:"Русский фрагмент"}],
  '50469': [{language:'unverified',provider:'Кинопоиск',url:'https://hd.kinopoisk.ru/film/df8649ab63dc43f4b859b32076e3efb7',label:'Трейлер · Кинопоиск'}, {language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/penthaus/trailers/54115?serieId=500386",label:"Русский фрагмент"}],
  '51568': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/koroleva-chhorin/trailers/54412",label:"Русский трейлер"}],
  '18628': [{language:'unverified',provider:'Кинопоиск',url:'https://hd.kinopoisk.ru/film/46aa3ea356395109b90f05736f2226e2',label:'Трейлер · Кинопоиск'}, {language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/legenda-sinego-morya/trailers/30765",label:"Русский фрагмент"}],
  '14844': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/lyubov-v-lunnom-svetelunnyij-svet-narisovannyij-oblakami/trailers/55131",label:"Русский фрагмент"}],
  '54146': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/razrushenie-k-vashim-uslugam/trailers/55088",label:"Русский фрагмент"}],
  '34433': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/smeh-v-vajkiki/trailers/55083?serieId=479233",label:"Русский фрагмент"}],
  '55452': [{language:'unverified',provider:'Кинопоиск',url:'https://hd.kinopoisk.ru/film/0053d344f2854218b9203965ada90b21',label:'Трейлер · Кинопоиск'}, {language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/dyavolskij-sudia/trailers/53359?serieId=494457",label:"Русский фрагмент"}],
  '40402': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/tan-edinstvennaya-lyubov-poslednyaya-missiya-angela-lyubov/trailers/55099?serieId=465316",label:"Русский фрагмент"}],
  '52346': [{language:'unverified',provider:'Кинопоиск',url:'https://hd.kinopoisk.ru/film/719e253ade7b44de9a14d76520761fb7',label:'Трейлер · Кинопоиск'}, {language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/moj-sosed-kumiho/trailers/55216?serieId=513265",label:"Русский фрагмент"}],
  '37455': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/30-no-17/trailers/55117?serieId=450283",label:"Русский фрагмент"}],
  '58876': [{language:'unverified',provider:'Кинопоиск',url:'https://hd.kinopoisk.ru/film/cd4364b2665a482b854d1d11c71e9ff3',label:'Трейлер · Кинопоиск'}, {language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/plohoj-i-sumasshedshij/trailers/55012?serieId=513136",label:"Русский фрагмент"}],
  '60970': [{language:'unverified',provider:'Кинопоиск',url:'https://hd.kinopoisk.ru/film/20f20b2d6f154a548f684727241b3d7d',label:'Трейлер · Кинопоиск'}, {language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/padayuschaya-zvezda-2022/trailers/55103?serieId=502781",label:"Русский фрагмент"}],
  '42120': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/doktor-yo-han--vrach-yo-han/trailers/55129?serieId=499291",label:"Русский фрагмент"}],
  '31843': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/nasha-pervaya-zhizn/trailers/55087?serieId=479255",label:"Русский фрагмент"}],
  '38468': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/vnutrennyaya-krasota/trailers/55098?serieId=473830",label:"Русский фрагмент"}],
  '56089': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/chernoe-solntse/trailers/53032",label:"Русский фрагмент"}],
  '36718': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/priberis-poluchshe/trailers/53529?serieId=496182",label:"Русский фрагмент"}],
  '61812': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/eva-/trailers/54229?serieId=502773",label:"Русский фрагмент"}],
  '45541': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/igra-obratnyij-otschet/trailers/81100",label:"Русский фрагмент"}],
  '58028': [{language:'unverified',provider:'Кинопоиск',url:'https://hd.kinopoisk.ru/film/ec7861ce765e4f18abe68eb3c6885e17',label:'Трейлер · Кинопоиск'}, {language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/schaste/trailers/53690",label:"Русский фрагмент"}],
  '38716': [{language:'unverified',provider:'Кинопоиск',url:'https://hd.kinopoisk.ru/film/6f6f3cd4c799468a9f9f3bcdf2a85030',label:'Трейлер · Кинопоиск'}, {language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/bojfrend/trailers/55133",label:"Русский фрагмент"}],
  '46325': [{language:'unverified',provider:'Кинопоиск',url:'https://hd.kinopoisk.ru/film/bba5450f04c24cad8f9e9fb3857e963d',label:'Трейлер · Кинопоиск'}, {language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/memorist/trailers/55116",label:"Русский фрагмент"}],
  '65508': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/reklamnoe-agentstvo/trailers/58960",label:"Русский фрагмент"}],
  '68335': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/bitva-za-schaste/trailers/65760",label:"Русский фрагмент"}],
  '15495': [{language:'unverified',provider:'Кинопоиск',url:'https://hd.kinopoisk.ru/film/4a4fb2614a98f84099da0bbd7c610a01',label:'Трейлер · Кинопоиск'}, {language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/ya-tebya-slyishu/trailers/55124",label:"Русский фрагмент"}],
  '26157': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/podozritelnyij-partner/trailers/55115",label:"Русский фрагмент"}],
  '32213': [{language:'unverified',provider:'Кинопоиск',url:'https://hd.kinopoisk.ru/film/cba67d44fddf461c8cb8f884cfb6c11c',label:'Трейлер · Кинопоиск'}, {language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/dva-sapoga-para/trailers/81091",label:"Русский фрагмент"}],
  '84279': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/akula-burya/trailers/130474",label:"Русский фрагмент"}],
  '2826': [{language:'ru',provider:"Иви",url:"https://www.ivi.tv/watch/tajna/trailers/55094",label:"Русский фрагмент"}],
  '42966': [{language:'ru',provider:"Кинопоиск",url:"https://www.kinopoisk.ru/film/1278808/video/172282/",label:"Русский тизер"}],
  '16150': [{language:'unverified',provider:'Кинопоиск',url:'https://hd.kinopoisk.ru/film/4d1d066e92763bdf83eae483120b2adf',label:'Трейлер · Кинопоиск'}, {language:'ru',provider:'Иви',url:'https://www.ivi.tv/watch/goblin-tokkebi/trailers/34001?serieId=61721',label:'Русский фрагмент'}], // Токкэби: фрагмент 1:29, не трейлер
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
  return urls.filter(t=>t.language==='unverified'||!trailerForFilm(id,t.language)).map(t=>({...t,label:t.label||(t.language==='ru'?'Русский трейлер':'Трейлер')}));
}
