// Only verified current offers, not informational title pages.
// 2026-12-23: a provider listing, explicit viewing action or subscription
// offer can be verified without logging in; actual playback is region/account
// dependent. Ambiguous pages (including "Буду смотреть") are omitted.
const ids=['62357','42756','75084','64111','46260','33840','62248','36183','16150','67633','7269','52656','42529','65502','45540','9440','86298'];
export const watchLinks=Object.fromEntries(ids.map(id=>[id,[]]));
function add(id,label,url,note){watchLinks[id].push({label,url,note,playable:true})}

// This title showed a real «Смотреть сериал» action, as opposed to
// «Буду смотреть». Prefer the online cinema's actual title URL.
add('33840','Кинопоиск','https://hd.kinopoisk.ru/film/43312e4bb2f646a9a9c58f41da44a15a','Просмотр указан; доступ зависит от подписки и региона');

// The current official film pages name the included subscription packages.
const okNote='Входит в подписки Okko; доступ зависит от региона и подписки';
for(const [id,path] of [['33840','my-mister'],['16150','dokkaebi'],['36183','kimbiseoga-wae-geureolkka'],['42529','hotel-delluna'],['9440','sigeuneol']])add(id,'Okko','https://okko.tv/serial/'+path,okNote);

// The season is listed with all episodes and marked Ivi exclusive, and
// Ivi's distribution partner confirms it; point to the actual season,
// not the SEO information-only landing page.
add('75084','Иви','https://www.ivi.tv/watch/hvataj-son-dzhe-i-begi/season1','В каталоге указан полный сезон и озвучка SoftBox; доступ зависит от региона');

const wink='Площадка указывает бесплатные серии; доступ зависит от региона';
for(const [id,path] of [['33840','moy-mister-year-2018'],['36183','chto-sluchilos-s-sekretarem-kim-year-2018'],['7269','vernutsya-v-1988-year-2015'],['42529','otel-del-luna-year-2019-111771860'],['9440','signal-year-2016'],['16150','demon-year-2016'],['86298','nashe-zolotoe-vremya-year-2025']])add(id,'Wink','https://wink.ru/series/'+path,wink);

// Defense in depth for future catalog entries; unverified and explicitly
// unavailable links must never render as watch options.
export function confirmedWatchLinks(filmId){
  return (watchLinks[filmId]||[]).filter(option=>option.playable===true);
}
