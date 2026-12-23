// Only verified current offers, not informational title pages.
// 2026-12-23: a provider listing, explicit viewing action or subscription
// offer can be verified without logging in; actual playback is region/account
// dependent. Ambiguous pages (including "Буду смотреть") are omitted.
const ids=['62357','42756','75084','64111','46260','33840','62248','36183','16150','67633','7269','52656','42529','65502','45540','9440','86298'];
export const watchLinks=Object.fromEntries(ids.map(id=>[id,[]]));
function add(id,label,url,note){watchLinks[id].push({label,url,note,playable:true})}

// Recheck the actual HD cinema separately from the region-dependent
// reference catalog. These are direct official cinema title URLs.
// The owner also confirmed availability for Tokkebi in Russia.
add('33840','Кинопоиск','https://hd.kinopoisk.ru/film/43312e4bb2f646a9a9c58f41da44a15a','Просмотр указан; доступ зависит от подписки и региона');

for(const [id,path] of [
 ['16150','4d1d066e92763bdf83eae483120b2adf'],
 ['36183','4905ddf8d582025d82b21435f101729c'],
 ['42529','486f23a90659d67d95f29ea7d73e0ab9'],
 ['9440','4718d68d065202b0a958933989a6e4e6']
])add(id,'Кинопоиск','https://hd.kinopoisk.ru/film/'+path,'Прямая страница онлайн-кинотеатра; доступ зависит от региона и подписки');

// Owner confirms viewing in Russia; Kino Mail independently lists a
// subscription offer. No direct HD identifier was found in public search.
add('86298','Кинопоиск','https://www.kinopoisk.ru/series/8431509/','Просмотр подтверждён пользователем в России; доступ зависит от региона и подписки');

// The current official film pages name the included subscription packages.
const okNote='Входит в подписки Okko; доступ зависит от региона и подписки';
for(const [id,path] of [['33840','my-mister'],['16150','dokkaebi'],['36183','kimbiseoga-wae-geureolkka'],['42529','hotel-delluna'],['9440','sigeuneol'],['7269','eungdaphara-1988']])add(id,'Okko','https://okko.tv/serial/'+path,okNote);

// The season is listed with all episodes and marked Ivi exclusive, and
// Ivi's distribution partner confirms it; point to the actual season,
// not the SEO information-only landing page.
add('75084','Иви','https://www.ivi.tv/watch/hvataj-son-dzhe-i-begi/season1','В каталоге указан полный сезон и озвучка SoftBox; доступ зависит от региона');

const wink='Площадка указывает бесплатные серии; доступ зависит от региона';
for(const [id,path] of [['33840','moy-mister-year-2018'],['36183','chto-sluchilos-s-sekretarem-kim-year-2018'],['7269','vernutsya-v-1988-year-2015'],['42529','otel-del-luna-year-2019-111771860'],['9440','signal-year-2016'],['16150','demon-year-2016'],['86298','nashe-zolotoe-vremya-year-2025']])add(id,'Wink','https://wink.ru/series/'+path,wink);

add('65502','DoramaLand','https://doramaland.studio/slava_25','На странице указаны все 16 серий с озвучкой SoftBox');

// Defense in depth for future catalog entries; unverified and explicitly
// unavailable links must never render as watch options.
export function confirmedWatchLinks(filmId){
  return (watchLinks[filmId]||[]).filter(option=>option.playable===true);
}
