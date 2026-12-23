# Общая фильмотека через Google Drive (предварительная настройка)

Для **двух доверенных людей** мы используем отдельную Google Таблицу, которая хранится на Диске. Сайт остаётся статическим на GitHub Pages, не требует платного сервера или открытой регистрации. Google хранит журнал: отдельная строка для добавления/удаления комментария, пожелания или личной отметки. Добавление строки вместо замены общего JSON предотвращает перезапись чужих изменений. Повтор операции после потерянного ответа не создаёт вторую запись в текущем сеансе.

**Не используйте проект, Client ID или файлы «Тихого дня».** Настройка выполняется отдельно, в новом проекте. Отдельный OAuth-проект настроен. Вход и запись владельца в настоящую таблицу подтверждены; второй участник пока не подключён.

## 1. Владелец создаёт Google-проект

1. Google Cloud Console → новый проект, например **Watch Together**.
2. APIs & Services → Enable APIs: **Google Sheets API**, **Google Drive API**, **Google Picker API**.
3. Google Auth Platform → Branding / Audience / Data Access: приложение External в Testing; добавить два **конкретных Google-аккаунта** как test users. Запрашиваем только `openid` и `https://www.googleapis.com/auth/drive.file` (доступ к явно выбранному файлу, не ко всему Диску).
4. Clients → Create client → Web application. Authorized JavaScript origins: `https://nokillmepliz.github.io` (без пути). При ручном локальном тесте добавить точный origin, например `http://localhost:8000`. Redirect URI для клиентского token model не нужен; Google Cloud может показывать другие поля в зависимости от версии консоли.
5. Google Cloud → APIs & Services → Credentials: создать браузерный API key, ограничить Websites по `https://nokillmepliz.github.io/*` и `https://docs.google.com/*` для iframe Google Picker (и точным локальным адресом только на время теста), ограничить API до Google Picker API. Если Google Picker выдаёт ошибку из-за ограничений, проверить официальную инструкцию, а не убирать ограничения целиком. Взять **project number** (числа, не project ID).
6. В конфигурацию сайта передать три публичных браузерных идентификатора: OAuth Client ID, restricted browser API key, project number. **Не публиковать client secret, access token, refresh token, e-mail участников или ID общей таблицы.** В конфигурации развёрнутой версии используются три публичных идентификатора отдельного проекта Watch Together. Browser API key виден в браузере по определению, поэтому ограничения обязательны.

## 2. Подготовить общую таблицу

В своём Google Drive создать пустую **Google Таблицу**, назвать вкладку строго `WatchTogether`. В первой строке A1:D1 указать четыре значения, каждое в отдельной ячейке (без кавычек):

| A1 | B1 | C1 | D1 |
|---|---|---|---|
| watch-together-v1 | actor | time | event |

Не добавлять формулы, пустые строки между событиями и другие данные на эту вкладку. Владелец сначала подключается через сайт, вводит имя «Саня», в Google Picker выбирает именно эту таблицу. Первый зарегистрированный аккаунт получает роль администратора. Затем через обычный интерфейс Google Drive владелец выдаёт доступ **Editor** второму конкретному Google-аккаунту (доступ Restricted, не «Anyone with the link»). Друг выбирает эту же таблицу через Google Picker и вводит своё имя. Третий участник не допускается приложением.

Не отправлять ссылку на таблицу публично и не добавлять её ID в код. Файл остаётся приватным; для совместной работы каждый получает права на один и тот же файл, затем отдельно разрешает приложению его открыть.

## 3. Контракт для интерфейса

```js
import { DriveSyncClient, createDrivePoller } from './drive-sync.js';
const drive = new DriveSyncClient({
  clientId: '', // OAuth Web Client ID
  apiKey: '',   // restricted browser API key
  appId: '',    // Google Cloud numeric project number
  filmIds: catalog.map(f => f.id)
});
if (drive.configured) {
  // Start loading libraries early, independently of clicking "Connect".
  await drive.prepare();
  // Only from a user-driven click (Google popup):
  // applyShared(await drive.connect({name: enteredName}));
}
// After connection:
// await drive.fetchSession();                         // returns server-compatible JSON
// await drive.request('action', {type:'status', film:'62357', status:'want'});
// await drive.request('action', {type:'comment', film:'62357', text:'...', spoiler:false});
// await drive.request('action', {type:'wish', text:'...'});
// await drive.request('action', {type:'delete-comment', id:'...'});
// await drive.request('action', {type:'delete-wish', id:'...'});
// await drive.request('action', {type:'wish-state', id:'...', state:'done'});
// await drive.request('logout', {});                     // disconnect; clear authentication in memory
const poll = createDrivePoller({
  refresh: () => refreshShared(),
  getView: () => route().view,
  onError: error => { /* show reconnect on AUTH_REQUIRED, once */ }
});
// poll.start() when connected; poll.reschedule() on route changes;
// poll.stop() when disconnected. Detail = 5 s; other views = 30 s; hidden tab = no polling.
```

Ответ точно соответствует уже используемому серверному контракту: `{mode:'shared',user:{id,name,admin},profiles,state:{version:1,profile,status,comments,wishes}}`. ID участников выводятся из подтверждённого Google OAuth `sub`, не из выбранного пользователем профиля. Профили деморежима и данные реальной таблицы не объединяются автоматически. Для импортов из демо нужна отдельная явно подтверждённая операция.

`connect({name, forcePicker:true})` повторно открывает файловый диалог. `chooseAccount:true` даёт выбор Google-аккаунта. При переподключении уже зарегистрированное имя сохранено в журнале. Таблица, которую участник выбрал, запоминается локально; общий журнал в локальное хранилище не записывается. В v0.4.6 пользователь может сохранить действующий access token только в sessionStorage текущей вкладки.

## Ограничения

- Это **не аналог защищённого серверного приложения**. Проверка Google Drive ограничивает доступ к таблице; любой её редактор может открыть Google Sheets и вручную изменить весь журнал. Ограничения авторства и роли администратора реализованы в приложении и применяются при воспроизведении событий, но не запрещают намеренное изменение файла доверенным редактором. Для недоверенных участников нужен backend с реальным контролем доступа.
- Google выдаёт короткоживущий access token. Он хранится в памяти, а при включённой галочке — также в sessionStorage этой вкладки до истечения срока (не более часа). Перезагрузка восстанавливает только действующий сеанс с проверкой Google; после истечения, выхода или закрытия вкладки обычно нужен новый вход. На общих устройствах снимите галочку. Скрипты того же origin могут читать sessionStorage, поэтому постоянный refresh token здесь не хранится. Без сервера нет безопасного способа хранить refresh token в статическом сайте. Не запрашивайте пароль или код Google у пользователя.
- В открытой карточке опрос каждые 5 секунд (12 чтений/мин на аккаунт), в остальных разделах — раз в 30 секунд. В скрытой вкладке опрос приостановлен. При возврате — немедленное обновление. Лимит Sheets API сейчас 60 чтений/мин на пользователя в проекте и 300 на проект; эта нагрузка ниже лимитов при двух открытых вкладках, но большое количество вкладок увеличивает её.
- Журнал воспроизводится в порядке строк. Это сохраняет параллельные добавления, но конфликт двух правок одного и того же статуса одного аккаунта разрешается последней записанной строкой. Операции имеют уникальный ID; при сомнительном результате повтор того же действия в текущей вкладке повторно использует этот ID. При ошибке `PENDING` повторите прежнее действие; не отправляйте другое, пока судьба предыдущей записи не ясна. После закрытия вкладки или выхода неопределённые операции нельзя автоматически повторить: сначала обновите данные и проверьте, сохранилась ли запись.
- Google Sheets не является полноценной базой данных. Не сортируйте/не редактируйте журнал руками, регулярно делайте резервную копию файла; при росте нужна миграция. Удаление в интерфейсе скрывает запись по событию-тумбстоуну, исторический текст остаётся в самом журнале и истории таблицы. Настоящее стирание потребует отдельного обслуживания. Офлайн изменения не принимаются без подтверждения Google; при потере связи интерфейс должен сохранить черновик.
- На настоящем Диске подтверждены вход, смена статуса, добавление и удаление комментария владельцем. Одновременная работа с двумя реальными аккаунтами ещё не подтверждена. Автоматические тесты симулируют Google API: две личности, параллельные вставки, отдельные статусы, дубликат после потерянного ответа, роли, ограничение двух участников, истечение токена и режимы опроса.

Официальные источники: [Google Identity Services token model](https://developers.google.com/identity/oauth2/web/guides/use-token-model), [Google Picker](https://developers.google.com/workspace/drive/picker/guides/web-picker), [области доступа Sheets](https://developers.google.com/workspace/sheets/api/scopes), [append](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets.values/append), [квоты Sheets](https://developers.google.com/workspace/sheets/api/limits), [OpenID Connect userinfo](https://developers.google.com/identity/openid-connect/openid-connect).

В версии 0.4.3 кнопка имени открывает редактор профиля: имя и маленький JPEG-аватар (96×96, не более 11 000 символов) сохраняются новым событием; личность Google, отметки и история остаются прежними. Аватар хранится в общей таблице и виден её двум доверенным редакторам.

## Оценки (0.5.0)
Новая оценка сохраняется в существующем журнале как `{"type":"rating","film":"62357","rating":8}`. Целое от 1 до 10; 0 снимает только собственную оценку. Общая таблица и её четырёхколоночный формат не меняются, прежние события продолжают читаться.
