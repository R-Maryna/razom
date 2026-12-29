# Етап 4 — QA, завершення й документація (не deploy)
Прочитай QA-AND-ROLLBACK.md.
1. Пройди матрицю перевірок, порівняй baseline. Видали legacy Vite entry/scripts та React Router лише якщо parity підтверджено. Не прибирай Vite dependency, потрібну Vitest. Не видаляй SQL/assets. Онови lockfile, перевір git diff/dependencies.
2. Онови root CLAUDE.md, README, docs/03-architecture.md, 04-auth-and-storage.md, 05-launch.md, 06-test-plan.md, PROGRESS.md, prompts/ та .env.example: прибери суперечливі Vite/SPA instructions; збережи продукт і правила. Старі Vite prompts познач superseded або адаптуй.
3. Послідовно lint, typecheck, unit, e2e, build/start. Production build, URL/reload, cookies, noindex, storage, RLS. Не друкувати secrets/PII.
4. Звіт actual pass/fail/blocked, localhost URL, наступний roadmap. Збережи rollback branch/checkpoint за погодженим workflow; не merge/push.
5. TODO: hosting/Vercel, SSL/DNS, production URL, SMTP/OAuth, policies, moderation, user testing у Рівному. Не виконувати зараз.
Зупинись із підсумком. Запитай перед merge.
