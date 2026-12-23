import {watchLinks as existing} from './watch-links.js?v=0.4.0';
import {newWatchLinks} from './catalog-added.js?v=0.5.8';

export const watchLinks={...existing,...newWatchLinks};

// Append verified title pages without mutating either source catalog.
function addPages(id,land,club){
  const links=[...watchLinks[id]];
  if(land)links.push({label:'DoramaLand',url:'https://doramaland.studio/'+land,note:'Серии и плеер на сайте DoramaLand.',playable:true});
  if(club)links.push({label:'DoramClub',url:'https://www.doramclub.com/'+club,note:'Доступные варианты перевода указаны на DoramClub.',playable:true});
  watchLinks[id]=links;
}

// Catalog ID, DoramaLand path, DoramClub path. The Glory already has DoramaLand in watch-links.js.
addPages('62357', 'neobichnyi_advokat_u_en_u_89', '2519-extraordinary-attorney-woo'); // Необычный адвокат У Ён У
addPages('42756', 'avariinaya_posadka_liyubvi_42', '4095-sarangui-bulsichak'); // Аварийная посадка любви
addPages('75084', null, '1277-hvataj-son-dzhje-i-begi'); // Хватай Сон Джэ и беги
addPages('64111', null, '1811-moving'); // Движение
addPages('46260', null, '3716-hospital-playlist'); // Мудрая жизнь в больнице
addPages('33840', null, '4650-my-mister'); // Мой мистер
addPages('62248', 'alhimia_dush_31', '2416-alchemy-of-souls'); // Алхимия душ
addPages('36183', 'sto_sluchilos_s_sekretaryom_kim_147', '4665-whats-wrong-with-secretary-kim'); // Что случилось с секретарём Ким?
addPages('16150', 'tokkebi_139', '5262-guardian-the-lonely-and-great-god'); // Токкэби
addPages('67633', 'koroleva_slyoz_20', '1329-queen-of-tears'); // Королева слёз
addPages('7269', null, '5482-reply-1988'); // Ответь мне, 1988
addPages('52656', 'vinchentso_39', '3008-vincenzo'); // Винченцо
addPages('42529', 'otel_del_luna_48', '4110-hotel-del-luna'); // Отель «Дель Луна»
addPages('65502', null, '2336-the-glory'); // Слава
addPages('45540', 'ithevon_klass_44', '3706-itaewon-class'); // Итхэвон класс
addPages('9440', null, '5231-signal'); // Сигнал
addPages('86298', null, '6843-nashe-zolotoe-vremja'); // Наше золотое время
addPages('50469', 'penthaus_06', '3597-the-penthouse-1'); // Пентхаус
addPages('51568', 'koroleva_chorin_41', '3608-mr-queen'); // Королева Чорин
addPages('18628', 'legenda_sinego_morya_150', '5252-the-legend-of-the-blue-sea'); // Легенда синего моря
addPages('14844', 'svet_luny_ocherchyonnyi_oblakom_2016_209', '5338-love-in-the-moonlight'); // Лунный свет, нарисованный облаками
addPages('38606', null, '4529-where-stars-land'); // Там, куда падают звёзды
addPages('54146', 'odnazhdi_razrushenie_voslo_v_dvier_moego_doma_38', '3010-doom-at-your-service'); // Разрушение вошло в дверь моего дома
addPages('35256', null, '4649-something-in-the-rain'); // Красивая нуна, что покупает мне еду
addPages('9530254', null, '4836-the-witch-part-1-the-subversion'); // Ведьма
addPages('23936', 'poka_ty_spysh_148', '4965-while-you-were-sleeping'); // Пока ты спишь
addPages('3704', 'chelovek_so_zvezdy_2013_205', '5800-my-love-from-the-star'); // Человек со звезды
addPages('34433', null, '4514-welcome-to-waikiki'); // Смех в Вайкики
addPages('18853', 'zolushka_i_chetire_rytsaria_125', '5248-cinderella-and-four-knights'); // Золушка и четыре рыцаря
addPages('48104', 'psih_no_vsio_v_poriadke_40', '3626-its-okay-to-not-be-okay'); // Псих, но всё в порядке
addPages('55452', 'dyavolskyi_sudya_76', '2987-the-devil-judge'); // Дьявольский судья
addPages('42120', 'doktor_yo_han_101', '4124-doctor-john'); // Доктор Ё Хан
addPages('3199', 'ubey_menya_istseli_menya_154', '5519-kill-me-heal-me'); // Убей меня, исцели меня
addPages('61812', null, '2380-eve'); // Скандал Евы
addPages('47199', 'my_vse_mertvy_129', '2632-all-of-us-are-dead'); // Мы все мертвы
addPages('25723', null, '4992-man-to-man'); // Лицом к лицу
addPages('38468', 'vnutrennyiaya_krasota_2018_228', '4618-the-beauty-inside'); // Внутренняя красота
addPages('52959', 'mysh_69', '2850-mouse'); // Мышь
addPages('45541', null, '3637-the-game-towards-zero'); // Игра: стремление к нулю
addPages('29783', null, '4940-heart-signal'); // Сигнал сердца
addPages('36184', null, '4663-my-secret-terrius'); // Териус позади меня
addPages('58349', null, '3195-extreme-debut-wild-idol'); // Экстремальный дебют: Дикий айдол
addPages('36718', 'uborka_so_strastyu_151', '4584-clean-with-passion-for-now'); // Уборка со страстью
addPages('8634', 'o_moya_venera_2015_181', '5481-oh-my-venus'); // О, моя Венера
addPages('52346', 'moy_sosed_kumiho_78', '3005-my-roommate-is-a-gumiho'); // Пугающее сожительство
addPages('4913', 'ona_byla_prekrasna_2015_208', '5476-she-was-pretty'); // Она была прекрасна
addPages('40402', 'poslednyaia_missia_angela_lyubov_81', '4185-angels-last-mission-love'); // Дан, единственная любовь
addPages('37455', '30_no_17_2018_211', '4549-still-17'); // 30, но 17
addPages('7139', null, '5535-oh-my-ghost'); // Мой призрак
addPages('9492008', null, '4003-the-swordsman'); // Мечник
addPages('58876', 'plohoy_i_sumashedshyi_97', '3109-bad-and-crazy'); // Плохой и сумасшедший
addPages('56089', null, '2998-the-veil'); // Чёрное солнце
addPages('40400', null, '4088-kill-it'); // Убей
addPages('9586047', null, '3415-seobok'); // Со Бок
addPages('57415', 'moe_imia_54', '2848-my-name'); // Моё имя
addPages('60970', 'padaiushaya_zvezda_88', '2370-shooting-stars'); // Падающая звезда
addPages('50036', null, '3533-alice-in-borderland'); // Алиса в Пограничье
addPages('55521', null, '3017-watashi-no-otto-wa-reitouko-ni-nemutte-iru'); // Мой муж спит в морозильной камере
addPages('62455', null, '2514-remarriage-desires'); // Чёрная невеста
addPages('31843', null, '4958-because-this-is-my-first-life'); // Эта жизнь — наша первая
addPages('9426', 'potomki_solnca_140', '5235-descendants-of-the-sun'); // Потомки солнца
addPages('3525', null, '5938-the-innocent-man'); // Хороший парень
addPages('3350', 'hiler_130', '5659-healer'); // Хилер
addPages('58028', 'shiastie_49', '2982-happiness'); // Счастье
addPages('38716', null, '4580-encounter'); // Бойфренд
addPages('49996', 'skazanie_o_kumiho_05', '3551-tale-of-the-nine-tailed'); // Сказание о кумихо
addPages('64033', 'slabyi_geroy_15', '283-1-weak-hero'); // Слабый герой
addPages('46325', 'memorist_70', '3826-memorist'); // Мемуарист
addPages('45922', null, '3899-graceful-friends'); // Элегантные друзья
addPages('66547', null, '1547-physical-100'); // 100 атлетов
addPages('9435366', null, '5191-fabricated-city'); // Подставной город
addPages('62221', 'boltun_30', '2285-big-mouth'); // Болтун
addPages('64227', 'lyubovnaya_bitva_165', '2048-love-to-hate-you'); // Любовная битва
addPages('65508', null, '1830-agency'); // Агентство
addPages('66734', 'obyazannosti_posle_skoly_2023_189', '1812-duty-after-school'); // Обязанности после школы
addPages('66960', null, '2024-the-starry-love'); // Любовь во время звездопада
addPages('59985', null, '2326-reset'); // Начало
addPages('64922', null, '2253-edge-of-friendzone'); // На краю френдзоны
addPages('68117', null, '1700-delightfully-deceitful'); // Выгодная афера
addPages('68335', null, '1667-battle-for-happiness'); // Счастливая битва
addPages('15495', 'iya_slyshu_tvoy_golos_2013_220', '5828-i-hear-your-voice'); // Я тебя слышу
addPages('44335', 'dnevnik_psihopata_85', '4227-psychopath-diary'); // Дневник психопата
addPages('49255', null, '3614-alice'); // Элис
addPages('69341', null, '1660-not-others'); // Незнакомки
addPages('69504', 'etot_roman_fors_mazhor_32', '1817-destined-with-you'); // Этот роман — форс-мажор
addPages('26157', 'podozritelnyi_partner_136', '5007-suspicious-partner'); // Подозрительный партнёр
addPages('41073', null, '4436-the-legends'); // Легенды
addPages('70384', 'i_dzhe_skoro_umresh_28', '1614-deaths-game'); // И Джэ, скоро умрёшь
addPages('34166', null, '5515-legend-of-mi-yue'); // Легенда о Ми Юэ
addPages('71229', null, '1186-serendipitys-embrace'); // Совпадение ли это?
addPages('77943', null, '1170-pokgun'); // Проект «Тиран»
addPages('77145', null, '1108-black-out'); // Белоснежка должна умереть
addPages('78878', null, '1131-dear-hyeri'); // Моей Хэри
addPages('71659', 'standartnaya_procsedura_idealnogo_braka_93', '1696-perfect-marriage-revenge'); // Идеальный брак
addPages('80363', null, '873-face-me'); // Посмотри на меня
addPages('61131', null, '2213-under-the-skin'); // Под кожей
addPages('77148', 'nomer_kotoryi_vy_nabrali_27', '1027-when-the-phone-rings'); // Номер, который вы набрали
addPages('32213', null, '4941-go-back-couple'); // Два сапога — пара
addPages('81891', 'etot_paren_chernyi_ognennyi_drakon_09', '719-jetot-paren-chernyj-ognennyj-drakon'); // Этот парень — чёрный огненный дракон
addPages('74399', 'kogda_zhizn_prepodnosit_mandariny_12', '695-when-life-gives-you-tangerines'); // Когда жизнь подбрасывает мандарины
addPages('9801604', null, '3417-shark-the-beginning'); // Акула: Начало
addPages('84279', null, '603-shark-the-storm'); // Акула: Шторм
addPages('56626', null, '2847-yumis-cells'); // Клетки Юми
addPages('71818', null, '604-the-prisoner-of-beauty'); // Узник красоты
addPages('71608', null, '1520-a-journey-to-love'); // Путешествие к любви
addPages('75761', null, '526-a-dream-within-a-dream'); // Сон во сне
addPages('74786', null, '850-the-double'); // Двойник
addPages('72935', 'vyhodi_zamuzh_za_moego_supruga_21', '1361-marry-my-husband'); // Выходи замуж за моего супруга!
addPages('91269208', null, '817-wall-to-wall'); // 84 м²
addPages('68562', null, '535-bitch-x-rich'); // Международная старшая школа Чхондам
addPages('52370', null, '3810-nothing-but-thirty'); // Всего лишь тридцать
addPages('85359', 'priatnogo_appetita_vashe_velichestvo_07', '441-bon-appetit-your-majesty'); // Шеф-повар тирана
addPages('86242', null, '423-confidence-queen'); // Аферисты по-корейски
addPages('81357', 'trigger_57', '506-trigger'); // Триггер
addPages('84807', 'sleplennyi_gorod_56', '275-the-manipulated'); // Слепленный город
addPages('87661', 'ne_stoylo_cselovatsia_105', '270-dynamite-kiss'); // Не стоило целоваться!
addPages('80054', 'czena_priznanyia_58', '258-the-price-of-confession'); // Цена признания
addPages('89805', 'iskusstvo_sary_116', '67-the-art-of-sarah'); // Искусство Сары
addPages('79124', null, '943-the-trunk'); // Багаж
addPages('89709', null, '74-bloody-flower'); // Кровавый цветок
addPages('86721', 'sirena_171', '60-sirens-kiss'); // Сирена
addPages('64232', 'vstretimsya_v_moey_19_zizni_170', '1916-see-you-in-my-19th-life'); // Встретимся в моей 19-й жизни
addPages('89678', 'boyfrend_po_zaprosu_142', '17-boyfriend-on-demand'); // Бойфренд по запросу
addPages('72131', null, '21-love-beyond-the-grave'); // Любовь за гранью смерти
addPages('83378', 'istinnoe_obrazovanie_2026_204', '6516-istinnoe-obrazovanie-2026'); // Истинное образование
addPages('90035', 'vtoroy_brak_imperatritsy_2026_250', '6844-vtoroj-brak-imperatricy'); // Второй брак императрицы
addPages('78050', null, '954-good-partner'); // Хороший партнёр

// Direct viewing pages for titles outside the original provider lists.
function addWatchPage(id, label, url, note, season) {
  const page = {label, url, note, playable:true};
  if (season) page.season = season;
  watchLinks[id] = [...watchLinks[id], page];
}

addWatchPage('9735168', 'Doramastart', 'https://doramastart.org/dorama/ya-vsegda-budu-lyubit-tebya/', 'Фильм 2020 года с субтитрами «АрхиАзия».');
addWatchPage('52514', 'Doramastart', 'https://doramastart.org/dorama/moej-zvezde/', 'Первый сезон «Моей звезде» (2021).', 1);
addWatchPage('52514', 'Doramastart', 'https://doramastart.org/dorama/moej-zvezde-2-nasha-nezakonchennaya-istoriya/', 'Второй сезон «Наша незаконченная история» (2022).', 2);
addWatchPage('9333713', 'Doramastart', 'https://doramastart.org/dorama/u-babuli-est-talant/', 'На выбор есть озвучки «Колобок» и Puski Production.');
addWatchPage('9333713', 'Doramy.info', 'https://doramy.info/11716-chertova-babulja.html', 'Фильм называется «Чёртова бабуля». Озвучка «Колобок».');
addWatchPage('91057001', 'PREMIER', 'https://premier.one/show/naslednik-2023', 'Фильм вышел под названием «Наследник» (2023). Нужна подписка.');
addWatchPage('91057001', 'viju', 'https://viju.ru/movies/naslednik/', 'Ищите фильм под названием «Наследник» (2023). Доступ по подписке.');
addWatchPage('65269', 'Doramastart', 'https://doramastart.org/dorama/edem-potomki-instinkta/', 'Для всех восьми серий выберите «vk — субтитры». Озвучены отдельные серии.', 1);
addWatchPage('65269', 'Doramastart', 'https://doramastart.org/dorama/edem-potomki-instinkta-2/', 'Второй сезон с озвучкой Sound Film или субтитрами.', 2);
addWatchPage('942190', 'Doramastart', 'https://doramastart.org/dorama/klassika/', 'Фильм 2003 года с озвучкой или субтитрами.');
addWatchPage('942190', 'Doramy.info', 'https://doramy.info/6342-klassika.html', 'Есть озвучка SoftBox и одноголосый перевод.');
addWatchPage('42966', 'Netflix', 'https://www.netflix.com/title/80232398', 'Нужна подписка Netflix. Доступ и языки зависят от страны.');
addWatchPage('1138111', 'Dorama.city', 'https://dorama.city/7454-salon-krasoty-v-seule.html', 'Фильм «Салон в Сеуле» (2023). Перевод AniStar & DEEP.');
addWatchPage('75589', 'Doramastart', 'https://doramastart.org/dorama/filtr/', 'Все 32 серии. Есть озвучка DubLik.Tv.');
addWatchPage('75589', 'Doramy.info', 'https://doramy.info/21626-filtr.html', 'На выбор есть озвучки Unicorn и DubLik.Tv, а также субтитры.');
addWatchPage('75589', 'WeTV', 'https://wetv.vip/en/play/1ijyvjw08wkemg5-Filter/g4100iwyu4n-EP01%3A%20Filter', 'Первая серия на WeTV с английскими субтитрами. Доступ зависит от региона.');

export function confirmedWatchLinks(id){
  return (watchLinks[id]||[]).filter(x=>x.playable===true);
}
