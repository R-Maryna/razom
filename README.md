# Разом — join.in.ua

**Життя цікавіше разом.**  
Знайди компанію для того, що любиш. У твоєму місті.

Адаптивний сайт для локальних зустрічей: прогулянки, ігри, кава, книжкові клуби. Це не dating і не квитковий сервіс. Пілот — Рівне.

**Стан:** працює локально. Staging і production ще не створені, публічний запуск заблокований [відкритими питаннями](docs/09-security-report.md#блокери-публічного-запуску).

## Що вміє

- Перегляд і пошук зустрічей без входу.
- Вхід без пароля: одноразовий код на пошту (Google підготовлений, але вимкнений).
- Створення зустрічі з фото, запис і відмова, «Мої зустрічі», збережені.
- Пошук населеного пункту в довіднику КАТОТТГ (29 703 записи, тимчасово окуповані недоступні для вибору).
- Скарги, блокування організатора, видалення акаунта.
- Підключення застосунків ШІ через MCP (`/mcp`): пошук, запис, створення зустрічей ([docs/11-mcp.md](docs/11-mcp.md)); у хмарі ще не ввімкнено.
- Українською, з режимом більшого тексту «Аа».

Поза MVP: чати, оплати, квитки, карти, рекомендації, мобільний застосунок.

## Стек

Next.js (App Router), React, TypeScript (strict), TanStack Query, react-hook-form + Zod, звичайний CSS. Supabase: PostgreSQL з RLS та RPC, Auth, Storage, одна Edge Function.

## Локальний запуск

Потрібні: Node.js (`^22.22.2`, `^24.15.0` або `>=26`), Docker і [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started).

```bash
npm install
npm run db:start        # локальна база; міграції застосовуються під час першого запуску
npm run db:settlements  # довідник населених пунктів із data/
npm run db:env          # створює .env.development.local з локальними значеннями
npm run db:seed         # вигадані зустрічі для перегляду (необовʼязково)
npm run dev             # http://localhost:3000
```

- Листи з кодом не надсилаються назовні: вони в локальній скриньці http://127.0.0.1:54324.
- Після роботи: `npm run db:stop`. Дані зберігаються.
- Нові міграції в наявній базі: `npx supabase migration up`, потім `npm run db:settlements`.
- `npm run db:reset` **стирає локальну базу**; після нього знову виконайте `db:settlements`.

Без бази `npm run dev` показує демонстраційні зустрічі лише для перегляду. У production-збірку вони не потрапляють.

Production-режим локально (після зупинки `npm run dev`): `npm run build && npm run start`. Ці команди не читають `.env.development.local`, тож значення бази задайте в оточенні.

Застосунок переведено з Vite на Next.js: сесія в cookies, каталог і сторінка зустрічі рендеряться на сервері. Адресу для canonical і sitemap задає `APP_SITE_URL`, індексацію вмикає `APP_ALLOW_INDEXING=true`. Потрібен хостинг із Node-сервером.

## Перевірки

| Команда | Що перевіряє | Потрібна база |
|---|---|---|
| `npm run lint`, `npm run typecheck` | стиль і типи | ні |
| `npm test` | unit- та UI-тести | ні |
| `npm run build` | production-збірка | ні |
| `npm run test:e2e` | браузер: гість, доступність, ширини екрана | ні |
| `npm run test:db`, `npm run db:check` | права доступу, RPC, Storage, видалення акаунта | так |
| `E2E_PROD=1 npm run test:auth` | те саме проти production-збірки | так |
| `npm run test:auth` | браузер: реєстрація, зустрічі, пошук, видалення | так |

Перед першими браузерними тестами: `npx playwright install chromium`. Тести з базою потребують імпортованого довідника. CI виконує всі ці перевірки в кожному pull request і після злиття в `main`; базу Supabase він запускає сам. `test:auth` там працює лише проти production-збірки.

## Структура

| Шлях | Вміст |
|---|---|
| `src/app` | маршрути Next.js; `@modal` — вікна поверх сторінки |
| `src/components`, `src/lib` | спільні елементи, утиліти |
| `src/features/` | `auth`, `events`, `settlements`, `profile`, `bookmarks` |
| `supabase/migrations/` | схема, RLS, RPC |
| `supabase/functions/delete-account/` | видалення акаунта |
| `supabase/tests/`, `e2e/`, `e2e-auth/` | тести бази та браузерні |
| `data/` | кодифікатор і перелік окупованих населених пунктів |
| `design/` | погоджені макети й токени |
| `templates/` | шаблон листа з кодом |
| `prompts/`, `CLAUDE.md` | етапи та правила для Claude Code |
| `AGENTS.md`, `.claude/` | вказівки для ШІ-агентів, скіл `ship-change` і три рецензенти (англійською) |

## Безпека

- Права перевіряє сервер (RLS і RPC), а не лише інтерфейс.
- У клієнті допускається тільки publishable key. `service_role`, паролі бази та SMTP ніколи не зберігаються в репозиторії.
- Назви змінних середовища — в `.env.example`. Значення тримайте у файлах `.env*.local`, які Git ігнорує.
- Фото зустрічей відкриті для всіх, хто має посилання.

## Типові дії

- **Відкрити новий населений пункт:** `update public.settlements set is_launched = true where id = '<код КАТОТТГ>';`
- **Модерація та ліміти** (5 зустрічей і 5 скарг на людину за добу): [docs/08-moderation.md](docs/08-moderation.md).
- **Оновити перелік окупованих:** замінити коди в `data/occupied-settlements.txt` і виконати `npm run db:settlements`.

## Документація

| Документ | Про що |
|---|---|
| [docs/PROGRESS.md](docs/PROGRESS.md) | що зроблено по етапах |
| [docs/01-product.md](docs/01-product.md) | продукт і MVP |
| [docs/02-design.md](docs/02-design.md) | дизайн і доступність |
| [docs/03-architecture.md](docs/03-architecture.md) | технічні контракти |
| [docs/04-auth-and-storage.md](docs/04-auth-and-storage.md) | вхід, пошта, фото |
| [docs/05-launch.md](docs/05-launch.md) | запуск, бюджет, пілот |
| [docs/06-test-plan.md](docs/06-test-plan.md) | план перевірок |
| [docs/08-moderation.md](docs/08-moderation.md) | модерація |
| [docs/09-security-report.md](docs/09-security-report.md) | звіт про безпеку та блокери |
| [docs/10-deploy.md](docs/10-deploy.md) | розгортання staging і відкат |
| [docs/11-mcp.md](docs/11-mcp.md) | застосунки ШІ: доступ, межі, ввімкнення |

Наступний етап — staging за [docs/10-deploy.md](docs/10-deploy.md).
