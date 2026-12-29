# Етап 0 — ТІЛЬКИ аудит і план
Я власниця Razom (join.in.ua). Переходимо з React + Vite на Next.js App Router, локально, без Vercel. Поточні функції й погоджені макети залишаються.
1. Прочитай чинний CLAUDE.md, README.md, docs/nextjs/CLAUDE-UPDATE.md, ARCHITECTURE.md, AUTH-SSR.md, QA-AND-ROLLBACK.md, product/design/contracts, settlement search SPEC (якщо є).
2. Перевір pwd/Git root — саме Razom. Git status, branch, scripts, lockfile, Node/npm versions, фактичні routes/providers, CSS/assets, env names без значень, Supabase clients/auth flows, migrations/типи, тестові сценарії. Не виводь секрети, auth state, remote credentials. Не скануй AquaAtlas чи home.
3. Знайди Vite imports, React Router hooks, window/localStorage, import.meta.env, assets, SSR-несумісні бібліотеки, auth storage, redirects та SEO. Визнач реальний статус demo/UI/data/auth/settlements/events.
4. Перевір docs/nextjs/SOURCES.md, запропонуй актуальний стабільний Next та сумісні Node LTS/React/TypeScript, без canary і масового оновлення залежностей.
5. За наявності локального конфіга та залежностей перевір baseline lint/typecheck/tests/build. Якщо потрібно інсталювати/запускати Docker або звертатися до хмари — уточни. Зафіксуй existing errors, візуальні еталони, route map, список файлів, тестів та ризиків. 
6. Запропонуй safe Git workflow: dirty tree не перезаписувати, не stash/reset/clean; після погодження migration/nextjs від checkpoint. Не роби git push, merge, rewrite history. Покажи rollback.
На цьому етапі не редагуй app, package.json, CLAUDE.md, DB. Зупинись після аудиту та списку питань.
