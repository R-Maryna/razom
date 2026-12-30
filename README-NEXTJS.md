> **Міграцію виконано** (етапи 0–4). Цей файл — архівна інструкція; поточні команди в `README.md`.

# Разом / join.in.ua — міграція на Next.js для Claude Code

Доповнення до початкового комплекту Razom та макетів settlements. Призначено для **існуючого** React + Vite проєкту на твоєму Mac, а не нового сайту з нуля. Поточний код/GitHub-репозиторій не наданий, тому точні зміни в коді Claude визначить після аудиту. Нічого автоматично не змінює в репозиторії, Supabase або домені.

## Рішення
- Next.js App Router, TypeScript strict, сумісний Node LTS, npm та один lockfile.
- Повноцінний Node SSR, без static export / Vercel-залежностей.
- Supabase Auth SSR через cookies; PostgreSQL, RLS, RPC і Storage зберігаємо.
- UI та функціонал без редизайну; КАТОТТГ та SettlementAutocomplete, якщо вони вже реалізовані. Окремий проєкт з AquaAtlas.
- Vercel, хостинг, HTTPS, DNS, SMTP та Google production — відкласти до окремого погодження. Домен join.in.ua лишається в HOSTiQ.

## Як встановити доповнення
1. Розпакуй архів. Скопіюй тільки папки `docs/nextjs/` та `prompts/nextjs/` у відповідні папки існуючого Razom. Не замінюй увесь проєкт й не перезаписуй наявний CLAUDE.md.
2. Відкрий існуючий репозиторій у VS Code та його термінал. За потреби перевір git status, впевнись що це Razom, не AquaAtlas.
3. Запусти `claude` та надішли:
   «Прочитай prompts/nextjs/00-audit.md. Виконай тільки аудит і план міграції на Next.js. Прочитай docs/nextjs/CLAUDE-UPDATE.md. Не переписуй наявний проєкт, не змінюй БД, DNS або Vercel. Після аудиту зупинись і покажи план».
4. Після затвердження плану передавай промпти послідовно. CLAUDE-UPDATE.md — постійні правила, які Claude має внести в існуючий CLAUDE.md після погодження; не додавай старі суперечливі правила нижче.
5. Відсутні функції познач як TODO, не вигадуй їх у міграції. Непрацюючий baseline треба відрізняти від регресії.

| Етап | Промпт | Готовність |
|---|---|---|
| 0 | 00-audit.md | Версії, Git, карта маршрутів, матриця «працює / не реалізовано», план |
| 1 | 01-framework.md | Next dev/build/start, міграція маршрутизації і стилів |
| 2 | 02-auth-ssr.md | Cookies, proxy, OTP, OAuth, guard, дві сесії |
| 3 | 03-data-seo.md | Server/Client boundaries, каталог, settlements, event metadata |
| 4 | 04-qa-cutover.md | Перевірки, документація, локальний запуск, безпечний rollback |

## Як працювати після міграції
```bash
npm run dev       # http://localhost:3000 (або погоджений вільний порт)
npm run lint
npm run typecheck
npm test         # одноразовий, не watch
npm run build
npm run start     # локальний production server, після зупинки dev
```
Claude підтвердить фактичні скрипти і порт. Для локального Supabase запускати Docker/CLI лише на час DB тестів. Пріоритет для Mac — обмежені завдання, без паралельних важких dev/build/test процесів.

Правила архіву: не інсталювати Vercel CLI, не підключати Vercel, не змінювати Git remote, не робити git push/merge без погодження, не запускати remote SQL/DB reset. Не копіювати ключі/токени в чат або Git.
