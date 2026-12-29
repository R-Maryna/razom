# Розгортання staging та production

> **Застаріло щодо фронтенду.** Інструкція описує Vite-збірку (`VITE_*`, `dist`, SPA fallback). Застосунок переходить на Next.js; розділи про збірку й хостинг буде переписано на етапі 4. Кроки щодо бази, довідника, функції та пошти чинні.

Спершу все проходиться на **staging**. Production — тільки після списку блокерів у `09-security-report.md` і окремого рішення власниці.

**Стан:** інструкція ще не виконувалася в хмарі. Локально перевірено: міграції на порожній базі, імпорт довідника у «віддаленому» режимі, функція видалення, staging-збірка.

## 0. Що потрібно мати

| Що | Для чого |
|---|---|
| Окремий **порожній** проєкт Supabase (регіон ЄС), не AquaAtlas | база, вхід, фото |
| **Project ref** (є в адресі панелі) і пароль бази | команди нижче |
| Служба SMTP та доступ до DNS домену | листи з кодом |
| Хостинг з HTTPS, наприклад `staging.join.in.ua` | сайт |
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
- **Email:** увімкнене підтвердження пошти; код із **6 цифр**, діє 1 годину.
- **Email Templates:** у «Confirm signup» і «Magic Link» — вміст `templates/otp-email.html`, тема «Код підтвердження — Разом».
- **SMTP Settings:** дані вашої служби; для домену налаштуйте SPF, DKIM і DMARC за її інструкцією.
- **Rate Limits:** після власного SMTP типовий ліміт — 30 листів на годину; за потреби підніміть.
- **Google:** лишається вимкненим.

Без власного SMTP вбудована пошта Supabase пише **лише членам команди проєкту**, 2 листи на годину: запросити тестувальників не вийде.

## 5. Збірка

Створіть `.env.staging.local` (Git його ігнорує):

```
VITE_SUPABASE_URL=https://<REF>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
VITE_APP_URL=https://staging.join.in.ua
VITE_GOOGLE_AUTH_ENABLED=false
VITE_NOINDEX=true
```

```bash
npm ci && npm run lint && npm run typecheck && npm test
npm run build -- --mode staging
```

Для production — `.env.production.local` без `VITE_NOINDEX=true` і `npm run build`.

## 6. Хостинг

Завантажується **лише вміст `dist/`**. Усі адреси, для яких немає файла, мають віддавати `index.html`, інакше `/events/<id>` не відкриється після оновлення сторінки.

Apache (файл `.htaccess` поруч з `index.html`):

```apache
RewriteEngine On
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule ^ index.html [L]
```

Nginx: `try_files $uri $uri/ /index.html;`

Бажані заголовки: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Content-Security-Policy: frame-ancestors 'none'`. Увімкніть перенаправлення HTTP → HTTPS. Тип сервера ще не відомий, тому ці налаштування не перевірені.

## 7. Перевірка staging

- [ ] Головна, `/events/<id>`, `/profile` відкриваються напряму й після оновлення.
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

- **Сайт:** перед завантаженням збережіть попередню теку `dist`; відкат — повернути її.
- **База:** міграції лише вперед. Помилку виправляє нова міграція; для production перед `db push` зробіть резервну копію.
- **Функція:** `git checkout <коміт> -- supabase/functions` і повторний `functions deploy`.
