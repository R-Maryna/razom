# Постійне оновлення CLAUDE.md — рішення від 2026-12-29

Це не файл для безумовної заміни CLAUDE.md. Після затвердження плану інтегруй ці правила у наявний файл, збережи інші погоджені продуктові/безпекові обмеження. Замінити суперечливі вимоги щодо Vite, React Router, SPA fallback, dist upload та VITE_*; не залишати два взаємовиключні стеки. Оновити стару документацію після виконання міграції. До завершення міграції Vite може тимчасово існувати лише на окремій migration branch.

## Stack & architecture
- Next.js App Router (актуальний стабільний, patch зафіксовано lockfile; перевірити Node LTS та React peer compatibility), React, TypeScript strict, npm. Не встановлювати canary/beta. Використовувати файлові маршрути Next.js; не підтримувати два активні маршрутизатори після завершення.
- Server Components за замовчуванням для публічного контенту; Client Components лише для hooks, forms, browser APIs, інтерактивності. Не перетворювати root layout на Client Component. Не передавати secrets або приватні дані у props/Flight payload. Використовувати React/Next.js версії з узгодженими peer dependencies.
- CSS Modules або чинний CSS, без редизайну; погоджена палітра #007F7A, #FFCC68, #EFF8F4. Зберегти категорії-картки, hero, фотографії, адаптивність, режим Аа, логотип, українські тексти, слоган «Життя цікавіше разом.» / «Знайди компанію для того, що любиш. У твоєму місті.».
- Supabase PostgreSQL + Auth + Storage. @supabase/supabase-js і @supabase/ssr; окремі browser/server clients, request-scoped cookie session, proxy.ts (Next >=16; middleware.ts лише для старої версії). Серверна перевірка user/claims; getSession() не доказ прав доступу. Застосовувати офіційну документацію встановленої версії. Proxy не є єдиним auth guard.
- Всі дії create/update/publish/cancel/join/leave/cover повинні проходити чинні RLS/RPC, не дублювати/послаблювати правила. Не змінювати схему через сам перехід фреймворку. Реальні типи генерувати з чинної локальної БД; не вигадувати таблиці чи RPC.
- SettlementAutocomplete — спільний доступний компонент для каталогу, профілю, форми подій. Офіційний КАТОТТГ, пошук на сервері, унікальний ID, область/район для однойменних, is_active та is_launched. Якщо ще не реалізовано — узгодити окремий етап, не маскувати як завершене.
- Публічний каталог без реєстрації; створення й участь для верифікованих користувачів із завершеним профілем та актуальними згодами. Після входу повернути до allowlisted internal route; участь підтверджується явно. OTP + Google OAuth, обмежити redirect allowlist. Не розкривати email/телефон.
- URL state для фільтрів, time Europe/Kyiv, timestamps UTC. TanStack Query тільки там, де потрібен клієнтський серверний стан; не дублювати серверні запити без потреби. Інвалідацію узгодити з server mutations та router refresh.
- SEO: публічні сторінки зустрічей з metadata, canonical, OG image, sitemap/robots. Лише published і доступні для індексації. Динамічні дані не глобально кешувати без явної політики; auth/private responses та Set-Cookie не кешувати. Guest public query виключно публічні поля. Non-public / auth / staging noindex.
- Ніяких service_role/secret у NEXT_PUBLIC_*, клієнтському bundle, Git або логах. Не передавати секрети до CDN, клієнтських компонентів чи metadata. Привілейовані операції — існуючі перевірені Edge Functions або окремо погоджений server-only endpoint. Не переносити secrets між проєктами.

## Deployment — відкладено
- Розробка локально (`npm run dev`); перевіряти `npm run build` + `npm run start`. Standard Next.js Node server; без `output: 'export'`. Не додавати Vercel CLI, @vercel/*, Vercel-specific storage або analytics.
- Хостинг/SSL/DNS/production auth settings поки TODO. join.in.ua реєстратор HOSTiQ. Не створювати хмарні ресурси, не змінювати DNS, не розгортати сайт, не купувати тарифи без окремої згоди.
- Всі env змінні documented у .env.example (тільки placeholders). .env.local і секретні файли ігноруються. Стабільні URL через валідовані env або trusted configuration. Тільки локальне середовище для dev / інтеграційних тестів.

## Migration & workflow
- Зберегти наявні файли, Git історію та незакомічені зміни; перед початком уточнити dirty worktree, не робити reset/clean/force push/stash без згоди. Окрема гілка migration/nextjs. Не торкатися AquaAtlas.
- Виконувати лише поточний етап prompts/nextjs/; після кожного тести, короткий звіт, оновлення PROGRESS.md, зупинка до наступного запиту. Не встановлювати зайві пакети та не запускати важкі процеси одночасно.
- Не виконувати DB migration, push, prod deploy чи merge без згоди. Якщо auth/OAuth не можна перевірити локально, познач blocker. Не вигадувати результати тестів.
