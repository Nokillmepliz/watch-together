// Direct official pages checked 2026-12-22. No inferred streaming availability
// from the mere existence of a title page.
const ids={62357:4934994,42756:1267353,75084:5457394,64111:4504681,46260:1281965,33840:1048567,62248:4872515,36183:1112966,16150:996611,67633:5229364,7269:944829,52656:1398913,42529:1228049,65502:4308954,45540:1256366,9440:965848,86298:8431509};
const kpPlayable=[33840,16150,7269,9440];
const kpSecondary=[36183,42529];
export const watchLinks=Object.fromEntries(Object.entries(ids).map(([id,kp])=>[id,[{
 label:'Кинопоиск',
 url:`https://www.kinopoisk.ru/series/${kp}/`,
 note:kpPlayable.includes(+id)?'Просмотр указан; доступ зависит от подписки и региона':kpSecondary.includes(+id)?'Карточка сериала; HD-страница существует, доступ нужно уточнить':'Информация о сериале; просмотр не подтверждён',
 playable:kpPlayable.includes(+id)
}]]));
function add(id,label,url,note,playable=true){watchLinks[id].push({label,url,note,playable})}
const okNote='Карточка онлайн-кинотеатра; доступ по подписке и региону, озвучка не уточнена';
for(const [id,path] of [[33840,'my-mister'],[16150,'dokkaebi'],[36183,'kimbiseoga-wae-geureolkka'],[7269,'eungdaphara-1988'],[42529,'hotel-delluna'],[9440,'sigeuneol']])add(id,'Okko',`https://okko.tv/serial/${path}`,okNote);
const ivi='Русская озвучка и субтитры указаны; условия просмотра уточняются';
add(75084,'Иви','https://www.ivi.tv/watch/hvataj-son-dzhe-i-begi','Русская озвучка SoftBox и субтитры указаны');
for(const [id,path] of [[33840,'moj-mister'],[16150,'goblin-tokkebi'],[36183,'chto-sluchilos-s-sekretarem-kim'],[7269,'vernutsya-v-1988'],[42529,'otel-del-luna'],[9440,'signal']])add(id,'Иви',`https://www.ivi.tv/watch/${path}`,ivi);
const wink='Бесплатные серии указаны; доступ и озвучку уточняйте';
for(const [id,path] of [[33840,'moy-mister-year-2018'],[36183,'chto-sluchilos-s-sekretarem-kim-year-2018'],[7269,'vernutsya-v-1988-year-2015'],[42529,'otel-del-luna-year-2019-111771860'],[9440,'signal-year-2016']])add(id,'Wink',`https://wink.ru/series/${path}`,wink);
add(16150,'Wink','https://wink.ru/series/demon-year-2016','Бесплатные серии и русская версия указаны; доступ уточняйте');
// Wink's Алхимия душ page explicitly showed playback unavailable, so omitted.

add(86298,'Wink','https://wink.ru/series/nashe-zolotoe-vremya-year-2025','Все 50 серий указаны бесплатными; доступ по региону');
