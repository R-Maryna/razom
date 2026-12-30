# Архітектура і контракти

## Вибір стеку
- Next.js App Router (стандартний Node-сервер, без static export і Vercel-залежностей) + React + TypeScript strict, npm з lockfile, Git. Маршрути — файли в `src/app`; TanStack Query для клієнтського серверного стану, react-hook-form + Zod для валідації.
- Supabase (`@supabase/supabase-js`, `@supabase/ssr`, лише public publishable key); PostgreSQL/RLS, Auth, Storage. Edge Functions для привілейованих операцій (видалення акаунта). Відокремлений проєкт від AquaAtlas.
- Сесія — у cookies. `src/proxy.ts` оновлює її перед рендером; `getSession()` не є доказом прав, proxy не є єдиним захистом: права перевіряють RLS і RPC.
- Хостинг має підтримувати HTTPS і постійний Node-процес. Статичного хостингу замало; SPA fallback не потрібен.
- Перевірки: ESLint, `next typegen` + `tsc`, Vitest + Testing Library, Playwright, axe-core. Vite лишився лише як залежність Vitest.
- Не додавати Redux чи сервер Express. Docker потрібен лише для локального Supabase; на Mac Eco Mode — запускати на час тесту, зупиняти після.

## Структура src
```
src/
  app/            маршрути, layout, providers; @modal — вікна поверх сторінки (parallel + intercepting routes)
  proxy.ts        оновлення сесії, Cache-Control: private, no-store
  components/     Button, Dialog, Input, Toast та інші спільні елементи
  features/       auth, events, settlements, profile, bookmarks
  lib/            supabase/{client,server,proxy,public}, navigation, env, site, dates
  styles/         tokens.css, global.css
  assets/         банер і логотип
  tests/          налаштування unit-тестів
  types/          database.generated.ts
```

## Межа сервера й клієнта
- Root layout і сторінки — Server Components; `'use client'` лише там, де потрібні hooks, форми чи API браузера.
- Головна й `/events/:id` отримують публічні дані на сервері анонімним клієнтом без cookies і передають їх TanStack Query. Особисті дані читає браузер під RLS; у серверному HTML їх немає.
- Нічого не кешується між запитами. Після мутації: оновлення TanStack Query та `router.refresh()`.
- Фото зустрічей — звичайний `<img>` (оптимізатор Next тримав би копії видалених фото в кеші).

## Роути
/ — каталог; /events/:id — деталі та deep link; /events/new — створення (guard); /events/:id/edit — редагування власної; /saved — збережені; /my-events — участь і організація; /login та /register (або route-backed dialog); /auth/callback — route handler (PKCE), помилки — /auth/error; /onboarding — профіль/згоди; /profile — налаштування; /terms, /privacy, /safety, /contact — документи/довіра; /oauth/consent — згода на доступ застосунку ШІ, /mcp — його адреса (docs/11-mcp.md); 404; також /robots.txt і /sitemap.xml. Усі внутрішні returnTo — лише відносні allowlisted routes, не зовнішні URL. Не сподіватися тільки на frontend guard.

## БД
Схема в supabase/migrations/. 
- settlements — довідник КАТОТТГ (id = офіційний код), повний імпорт `npm run db:settlements`. is_active — чинність у довіднику, is_launched — чи працює тут сервіс (пілот: лише Рівне), popular_rank — «Популярні міста». is_occupied — тимчасово окуповані (data/occupied-settlements.txt), недоступні для вибору. Публічне лише читання; пошук — RPC search_settlements (назва або «назва, область чи район», до 15 результатів). Нормалізація апострофа, Unicode, пробілів; pg_trgm для помилок друку.
- categories — стабільні slug ID.
- profiles — тільки ім'я та місто, без email. Гості бачать лише профілі організаторів публічних зустрічей; учасник також свій, організатор — записаних на його зустрічі. profile_consents — приватна історія версій.
- events — owner_id, category_id, settlement_id, title, description, place, starts_at timestamptz, capacity, participant_count (включає власника), cover_path, status, timestamps. Draft → published → cancelled/hidden; hidden тільки адміністратор.
- event_participants — composite PK; не зберігати організатора як рядок; count + locking захищають останнє місце.
- bookmarks — composite PK, власні рядки; blocked_users — приватні.
- reports — приватна скарга; адмінський доступ через окремі привілеї.
- app_policy_versions — поточні версії умов і приватності (для локального тесту v1-draft); production замінити погодженими документами.

RPC (... точні імена та параметри див. SQL):
delete_account_data (лише service_role, з функції delete-account), has_current_profile, complete_profile, create_event, update_event, set_event_cover, publish_event, discard_draft, cancel_event, join_event, leave_event, report_event. 
Власні saved/blocked — прямий CRUD під RLS. Публічний каталог — select опублікованих майбутніх events, category/city/profile join, pagination order starts_at,id. Завантажити blocked_users поточного користувача і виключити їх owner_id у каталозі; це персональний фільтр, а не таємність публічних подій. RPC join_event забороняє участь при блокуванні в будь-якому напрямі. Уникай select('*') на приватних таблицях.
Profile/consents query після Auth. Join/leave invalidate details/catalog/my-events; не показувати оптимістичний success до підтвердження БД. RPC помилки мапити на конкретний український текст (AUTH_REQUIRED, PROFILE_REQUIRED, EVENT_FULL, EVENT_NOT_AVAILABLE, FORBIDDEN, INVALID_*).
 
## Час
Ввести локальні дату+час, конвертувати через Europe/Kyiv (DST) за допомогою перевіреної timezone бібліотеки/Temporal polyfill. Зберігати UTC timestamptz, відображати Europe/Kyiv. Фільтри формувати через локальні межі дат (не додавання 24 годин у DST); «на вихідних» субота та неділя найближчих вихідних (якщо вже неділя — сьогодні). Перевірити минулі дати на сервері.

## Production межі
Публічні події читаються без логіну; RLS + grant захищають приватні дані. Secret/service_role тільки Edge Functions. Розділити staging та production, протестувати security advisor. До публічного запуску реалізувати серверну функцію account deletion з перевіреним JWT, видаленням/анонімізацією даних за затвердженою політикою, Storage cleanup, rate limiting, логами без PII та процедурою модерації. Немає реальних secrets у файлах.
