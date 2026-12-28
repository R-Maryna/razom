# Архітектура і контракти

## Вибір стеку
- Vite + React + TypeScript strict, npm, Git. React Router для сторінок, TanStack Query для серверного стану, react-hook-form + Zod для валідації.
- Supabase JS client (public publishable key); PostgreSQL/RLS, Auth, Storage. Edge Functions для привілейованих операцій, наприклад видалення акаунта. Відокремлений проєкт від AquaAtlas.
- Статичний frontend на join.in.ua; перевірити, чи хостинг підтримує HTTPS та SPA fallback. Без доступу до хостингу не обирати серверні команди. SEO: SPA проста, але перед масштабуванням оцінити пререндеринг/SSR, sitemap і метатеги подій.
- Node LTS сумісний із поточною Vite. Зафіксувати версії npm lockfile, ESLint/Prettier за потреби, Vitest, React Testing Library, Playwright, axe-core.
- Не додавати Redux, сервер Express або Docker для frontend. Docker потрібен лише якщо обрано локальний Supabase CLI; на Mac Eco Mode — запускати локальний stack на час тесту, зупиняти після.

## Пропонована структура src
```
src/
  app/                 router, providers, AppLayout, ErrorBoundary
  components/ui/       Button, Dialog, Input, Select, Toast, Skeleton
  features/auth/      AuthProvider, OTP, OAuth callback, setup, guard
  features/events/    api, schemas, filters, list, details, form, EventCard
  features/profile/   profile, consent, settings
  features/bookmarks/ guest merge, authenticated CRUD
  features/safety/    report, block
  lib/                supabase, date/time, image compression, errors
  styles/             tokens.css, global.css
  assets/             approved hero/logo assets
  types/              database.generated.ts
  tests/
```
Не створюй новий Vite проєкт поверх файлів архіву. Створи тимчасовий scaffold у підпапці, перенеси лише потрібні файли до кореня, видали лише власний тимчасовий scaffold. Альтернативно frontend/ з усіма командами всередині, задокументувати вибір.

## Роути
/ — каталог; /events/:id — деталі та deep link; /events/new — створення (guard); /events/:id/edit — редагування власної; /saved — збережені; /my-events — участь і організація; /login та /register (або route-backed dialog); /auth/callback — OAuth; /onboarding — профіль/згоди; /profile — налаштування; /terms, /privacy, /safety, /contact — документи/довіра; 404. Усі внутрішні returnTo — лише відносні allowlisted routes, не зовнішні URL. Не сподіватися тільки на frontend guard.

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
