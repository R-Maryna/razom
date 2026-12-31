# Розгортання staging та production

Спершу все проходиться на **staging**. Production — тільки після списку блокерів у `09-security-report.md` і окремого рішення власниці.

**Стан:** інструкція ще не виконувалася в хмарі. Локально перевірено: міграції на порожній базі, імпорт довідника у «віддаленому» режимі, функція видалення, production-збірка Next.js і `next start`. Хостинг, HTTPS і reverse proxy не перевірені.

## 0. Що потрібно мати

| Що | Для чого |
|---|---|
| Окремий **порожній** проєкт Supabase (регіон ЄС), не AquaAtlas | база, вхід, фото |
| **Project ref** (є в адресі панелі) і пароль бази | команди нижче |
| Служба SMTP та доступ до DNS домену | листи з кодом |
| Хостинг з HTTPS і **постійним Node-процесом** (Node 24 LTS або 26), наприклад для `staging.join.in.ua` | сайт |
| Docker і `npm run db:start` на вашому комп'ютері | імпорт бере `psql` із локального контейнера |

Паролі та секретні ключі не записуйте у файли проєкту й не надсилайте в чат.

## 1. База

```bash
supabase login
supabase link --project-ref <REF>
supabase migration list --linked      # у новому проєкті праворуч порожньо
supabase db push --linked --dry-run   # лише показує, що буде застосовано
supabase db push --linked
```

Якщо в проєкті вже є таблиці чи чужі міграції, **зупиніться**: ці міграції розраховані на новий проєкт. `supabase db reset` для хмарної бази не запускати.

Ці команди потрібні лише для першого розгортання. Далі нові міграції застосовує GitHub Actions (нижче, «Міграції після злиття»).

Не виконуйте `supabase config push`: `supabase/config.toml` містить локальні адреси й налаштування.

## 2. Довідник населених пунктів

У панелі: **Connect → Session pooler** (пряме підключення працює лише по IPv6). Підставте пароль; спецсимволи в ньому треба кодувати (`@` → `%40`, `#` → `%23`).

```bash
read -rs "SUPABASE_DB_URL?Рядок підключення: " && export SUPABASE_DB_URL   # не потрапляє в історію
npm run db:settlements -- --remote --project=<REF> --dry-run   # перевірка, без запису
npm run db:settlements -- --remote --project=<REF>
unset SUPABASE_DB_URL
```

Очікується: `чинних: 29703, нечинних: 0, окупованих: 4011`. Скрипт не почне роботу, якщо рядок веде не в `<REF>`. Повторний запуск безпечний.

## 3. Серверна функція

```bash
supabase functions deploy delete-account --project-ref <REF>
```

Ключі вона отримує від Supabase сама, додавати секрети не потрібно.

## 4. Вхід і пошта (панель → Authentication)

- **URL Configuration:** Site URL — `https://staging.join.in.ua`; Redirect URLs — `https://staging.join.in.ua/auth/callback`.
- **Email:** увімкнене підтвердження пошти, пароль щонайменше 8 символів, **Secure password change** увімкнене. **Phone → Confirm phone** увімкнене: тоді реєстрація не розкриває, чи зайнята пошта.
- На безкоштовному плані нові проєкти [не можуть редагувати шаблони листів без власного SMTP](https://supabase.com/changelog/46599-changes-to-email-template-customisation-on-free-tier), тому спершу налаштуйте SMTP.
- **Email Templates:** «Confirm signup» — `templates/auth/confirm-signup.html`, «Reset password» — `templates/auth/reset-password.html`.
- **SMTP Settings:** дані вашої служби; для домену налаштуйте SPF, DKIM і DMARC за її інструкцією.
- **Rate Limits:** після власного SMTP типовий ліміт — 30 листів на годину; за потреби підніміть.
- **Google:** лишається вимкненим.

Без власного SMTP вбудована пошта Supabase пише **лише членам команди проєкту**, 2 листи на годину: запросити тестувальників не вийде.

## Тестовий запуск на Vercel

Замість розділів 5–6, якщо обрано Vercel. План Hobby — лише для некомерційного використання. Спершу виконайте розділи 1–3.

1. [vercel.com](https://vercel.com) → увійти через GitHub → **Add New → Project** → імпортувати репозиторій, гілка `main`. Framework — Next.js, команди збірки не змінювати.
2. **Environment Variables:** шість змінних із розділу 5. Замість `staging.join.in.ua` — адреса проєкту `https://<назва>.vercel.app`; `APP_ALLOW_INDEXING=false`. Secret і `service_role` ключі не додавати.
3. **Deploy.** Якщо видана адреса інша, виправте `NEXT_PUBLIC_APP_URL` та `APP_SITE_URL` і зробіть **Redeploy**.
4. **Settings → Functions → Function Regions:** найближчий до бази (регіон видно в панелі Supabase; для `eu-west-1` — Дублін, `dub1`); потім **Redeploy**.
5. У Supabase (розділ 4) Site URL — адреса Vercel, Redirect URL — `<адреса>/auth/callback`.

### Не випускати без перевірок

GitHub Actions (`.github/workflows/ci.yml`) запускає в кожному pull request і після злиття в `main` два завдання: `checks` (lint, типи, unit, build, браузер без бази) і `database-and-sign-in` (права доступу, вхід, зустрічі, видалення акаунта на тимчасовій базі). Самі по собі вони нічого не блокують. Власниця репозиторію один раз вмикає:

1. **GitHub** → [Settings → Rules → Rulesets](https://github.com/R-Maryna/razom/settings/rules) → **New ruleset → New branch ruleset**. Enforcement status — **Active**; Target branches → **Include default branch**; увімкнути **Require a pull request before merging** (Required approvals — 0) та **Require status checks to pass**, у ньому додати `checks` і `database-and-sign-in` та увімкнути **Require branches to be up to date before merging**. **Bypass list → Add bypass → Repository admin**, режим **For pull requests only**: інакше навіть власниця не зможе злити виправлення міграції, що впала (нижче). Після цього прямий push у `main` не працює.
2. **Vercel** → проєкт → **Settings → Build and Deployment → Deployment Checks → Add Checks → GitHub** → вибрати ті самі два завдання (і `apply-migrations`, коли його налаштовано — нижче). У **Settings → Environments → Production** автоматичне призначення домену має бути ввімкнене. Vercel тоді збирає версію, але [не випускає її, доки перевірки не пройдуть](https://vercel.com/docs/deployment-checks).

Документація Vercel говорить про «custom production domains»; чи утримується так само адреса `*.vercel.app`, перевірте на першому злитті. Якщо завдання перейменовано, оновіть обидва налаштування.

### Міграції після злиття

Після злиття в `main`, коли `checks` і `database-and-sign-in` пройшли, завдання `apply-migrations` застосовує нові міграції до хмарної бази. Функцію `delete-account` і налаштування Supabase воно не змінює: їх і далі оновлюють вручну (розділи 3 і 4).

Перед злиттям `database-and-sign-in` перевіряє міграції: будує базу з `main` із довідником і демозустрічами, додає нові міграції тією самою командою, що й у хмарі, і проганяє на результаті всі тести бази та входу. Також не пропускає зміну міграції, яка вже є в `main`, і файл із назвою, яку Supabase мовчки пропустив би.

Власниця репозиторію один раз налаштовує, після ruleset із попереднього розділу:

1. **GitHub** → [Settings → Environments](https://github.com/R-Maryna/razom/settings/environments) → **New environment** → назва `production-database`.
2. Там само **Deployment branches and tags → Selected branches and tags** → додати лише `main`. Тоді пароль бази недоступний з інших гілок.
3. Там само **Environment secrets → Add environment secret**: назва `SUPABASE_DB_URL`, значення — рядок підключення з панелі Supabase (**Connect → Session pooler**, як у розділі 2) з паролем бази. Спецсимволи в паролі кодувати: `%` → `%25`, `@` → `%40`, `#` → `%23`, `/` → `%2F`. Не додавайте його в Repository secrets.
4. Бажано **Required reviewers** → власниця. Без цього кожен, хто може зливати в `main`, може змінити базу або отримати її пароль, змінивши `ci.yml`. Із цим кожне злиття чекає на схвалення, навіть якщо нових міграцій немає; перед схваленням перегляньте зміни в `.github/`, `package-lock.json` і `supabase/migrations`.
5. **Vercel** → Deployment Checks (вище): додати ще `apply-migrations`. Без цього сайт може оновитися раніше за базу. У GitHub ruleset це завдання не додавати: у pull request воно не виконується.

Доки секрету немає, `apply-migrations` після кожного злиття завершується помилкою, а міграції треба застосовувати вручну (розділ 1).

Резервної копії завдання не робить. Перед міграцією, що видаляє чи переписує дані, зробіть копію самі.

**Якщо завдання впало,** міграція з помилкою не лишає змін: вона застосовується повністю або ніяк (якщо у файлі немає команд після `commit;`). Міграції перед нею вже застосовані. Журнал публічний, тому показує лише назву міграції та код помилки: повний текст може містити дані людей. Його видно, якщо виконати `db push` вручну (розділ 1).
- Збій зв'язку чи пароль: виправте й натисніть **Re-run failed jobs**.
- Помилка в самій міграції: виправте її файл новим pull request. Тести перевірять виправлену версію, але крок «Migrations already in main are unchanged» буде червоним. Лише в цьому випадку, і якщо червоний тільки він, власниця зливає попри нього. Якщо червоні ще й `db:settlements` чи `db:seed`, бо скриптам потрібна саме ця міграція, після злиття застосуйте її вручну (розділ 1).

Кожен push у `main` оновлює сайт (з Deployment Checks — після успішних перевірок). Адреси preview-збірок у Redirect URLs не входять, тож вхід на них не працюватиме.

## 5. Збірка

Застосунок — Node-сервер Next.js. Звичайного «статичного» хостингу (лише файли) **недостатньо**. Перед вибором перевірте, чи тариф дозволяє запускати Node-застосунок; хостинг обирає власниця.

На сервері (або там, де збираєте) створіть `.env.production.local` — Git його ігнорує:

```
NEXT_PUBLIC_SUPABASE_URL=https://<REF>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
NEXT_PUBLIC_APP_URL=https://staging.join.in.ua
NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=false
APP_SITE_URL=https://staging.join.in.ua
APP_ALLOW_INDEXING=false
```

```bash
npm ci
npm run lint && npm run typecheck && npm test
npm run build
```

`NEXT_PUBLIC_*` вбудовуються в збірку: після зміни зберіть заново, staging-збірку не переносьте на production. `APP_ALLOW_INDEXING=true` — лише для production після погодження. `node_modules` і `.next` з Mac на Linux-сервер не копіюйте: збирайте на тій самій системі, де запускаєте.

## 6. Запуск і хостинг

```bash
npm run start -- -H 127.0.0.1 -p 3000
```

- Процес має перезапускатися після збою та перезавантаження (засіб залежить від хостингу).
- Перед ним — reverse proxy з HTTPS і перенаправленням HTTP → HTTPS, який передає `Host` та `X-Forwarded-Proto`.
- Не кешуйте сторінки на proxy чи CDN: застосунок віддає `Cache-Control: private, no-store`. Кешувати можна `/_next/static/`.
- SPA fallback і `.htaccess` із перенаправленням на `index.html` не потрібні.
- Бажані заголовки (застосунок їх ще не додає): `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Content-Security-Policy: frame-ancestors 'none'`.

## 7. Перевірка staging

- [ ] Головна, `/events/<id>`, `/profile` відкриваються напряму й після оновлення; неіснуюча адреса дає 404.
- [ ] У відповідях є `noindex`; cookies сесії мають `Secure`.
- [ ] Реєстрація на сторонню адресу: лист прийшов, код приймається, не в спамі.
- [ ] Пошук «Рівне»; окупованих міст у виборі немає.
- [ ] Двоє людей: створення з фото, запис, відмова, редагування, скасування.
- [ ] Шоста зустріч за добу відхиляється.
- [ ] Видалення тестового акаунта разом із фото.
- [ ] Скарга з'являється в черзі (`08-moderation.md`), приховування працює.
- [ ] У панелі: Security Advisor без критичних зауважень; **Database → Cron Jobs** містить `razom-purge-reports`.
- [ ] Телефон (Android та iPhone), Safari, VoiceOver.

Демодані (`db:seed`) у хмару не завантажуються.

## 8. Відкат

- **Сайт:** кожен випуск збирайте в окрему теку; відкат — запустити процес із попередньої. Інший спосіб: `git checkout <попередній коміт>`, `npm ci`, `npm run build`, перезапуск.
- **База:** міграції лише вперед. Помилку виправляє нова міграція; перед ризикованою міграцією зробіть резервну копію до злиття.
- **Функція:** `git checkout <коміт> -- supabase/functions` і повторний `functions deploy`.
