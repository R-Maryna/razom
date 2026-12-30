# Разом — комплект авторизації для Claude Code
Затверджено: класична форма email + пароль, окремі кнопки Google і телефону, фірмовий логотип, пароль мінімум 8 символів. Попередній email OTP як спосіб входу більше не потрібен; SMS OTP для телефону лишається. Next.js App Router та Supabase SSR. Хостинг/DNS/Vercel не змінюємо без окремого дозволу.

## Як використати
1. Розпакуй, обережно скопіюй нові папки docs/auth, design/reference/auth, prompts/auth і templates/auth у чинний проект Разом. Не замінюй наявні CLAUDE.md, .env, міграції, дизайн.
2. Відкрий design/reference/auth/index.html у браузері. Перемикач зверху — тільки для демонстрації. Вхід і реєстрація без перемикачів у production. Інші екрани: телефон, SMS, лист, забутий пароль, новий пароль, профіль. На вузькому екрані форми складаються в одну колонку. Можна відкривати ?screen=login або ?screen=register.
3. У Claude Code надішли: «Прочитай prompts/auth/00-audit.md і docs/auth/SPEC.md. Виконай лише аудит, запропонуй безпечний план авторизації та зупинись».
4. Після затвердження — prompts/auth/01-email-password.md, 02-google.md, 03-phone.md, 04-qa.md.
5. Claude має оновити існуючий CLAUDE.md та документацію: docs/04-auth-and-storage.md, docs/nextjs/AUTH-SSR.md, docs/01-product.md, README, env example, старі промпти, PROGRESS. Не залишати суперечливих вимог щодо email OTP, 12 символів або обов'язкового email для phone-only.

## Файли
- design/reference/auth/index.html — інтерактивний дизайн еталон, лише demo.
- docs/auth/SPEC.md — UI та сценарії, маршрути, API, privacy/security.
- docs/auth/PROVIDERS.md — Google, SMTP, SMS, локальна перевірка, production TODO.
- docs/auth/RLS-CHANGE.md — зміна verified identity, SQL-чернетка та безпечний порядок.
- docs/auth/QA.md — acceptance matrix.
- prompts/auth — поетапні завдання.
- templates/auth — проєкти email-шаблонів з посиланнями, не активувати до тесту.
 
Не є готовою авторизацією, не змінено код GitHub і не підключено сервіси. В HTML не вводити реальні дані. Кольорову іконку Google у прототипі наведено як візуальний референс; для продукту завантажити офіційний asset із Google branding guidelines. Синтаксис JS та цілісність комплекту перевірені; повноцінний браузерний, SQL та provider integration тест необхідно виконати у реальному проєкті.
