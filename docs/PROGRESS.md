# Progress

- [x] Погоджено концепцію, палітру, категорії-картки та новий слоган.
- [x] Створено package ТЗ, дизайн-еталон, проєкт SQL.
- [x] Stage 0: scaffold, plan, git (перевірено 2026-12-28; чекає на погодження та коміт)
- [ ] Stage 1: UI
- [ ] Stage 2: локальна БД та RLS tests
- [ ] Stage 3: Auth
- [ ] Stage 4: event workflows
- [ ] Stage 5: safety / QA
- [ ] Stage 6: staging, production launch after approval

## Етап 0 — фактичні результати (2026-12-28, macOS, Node 26.12.0, npm 11.20.0)

| Перевірка | Результат |
|---|---|
| `npm run lint` | PASS |
| `npm run typecheck` | PASS |
| `npm test` | PASS: 28 тестів, 2 файли |
| `npm run build` | PASS |
| `npm run test:e2e` | PASS: 6 тестів (Chromium, ширини 1280 і 320) |
| `npm audit` | 0 відомих вразливостей |
| Build із фіктивними `sb_secret_…` та `VITE_SMTP_PASSWORD` | зупиняється, як очікувано |
| Демодані у production `dist` | відсутні |
| GitHub Actions (`.github/workflows/ci.yml`) | NOT RUN: remote-репозиторію немає |
| Safari, VoiceOver, порівняння з еталоном | NOT RUN: UI ще не створено |

### Команди
`npm install`, `npm run dev` (http://localhost:5173), `lint`, `typecheck`, `test`, `test:watch`, `build`, `preview`, `test:e2e`.
Перший запуск e2e потребує `npx playwright install chromium`.

### Структура
Застосунок у корені репозиторію: `src/app`, `src/components/ui`, `src/features/events` (контракт `api.ts`, демодані у `fixtures/`), `src/lib`, `src/styles`, `src/tests`, `e2e`. Alias `@/` → `src/`. Решта тек з `docs/03-architecture.md` з'являться разом із кодом.

### Залежності
- Додано: React 19, React Router 8, TanStack Query 5, Zod 4; для розробки Vite 8, Vitest 5, Testing Library, Playwright, axe.
- TypeScript 6.0, а не 7: typescript-eslint поки не підтримує 7.
- ESLint 9 (вже не підтримується), а не 10: eslint-plugin-jsx-a11y ще не підтримує 10. Оновити, коли з'явиться підтримка.
- Пізніше: react-hook-form (етап 1), supabase-js (етапи 2–3), бібліотека часових зон (етап 1).

### Обмеження
- Сторінки, крім головної та 404, є заглушками; guard маршрутів ще немає.
- Головна тимчасова: погоджений дизайн переноситься на етапі 1.
- Production-збірка не має джерела подій і показує «Каталог зустрічей ще не підключено».

### Наступний крок
`prompts/01-ui.md` — лише після дозволу власниці.

## Рішення власниці перед етапом 1 (2026-12-28)
1. Переносимо лише компонування з категоріями в лівій колонці, без перемикача варіантів.
2. До 400 px дозволено відійти від макета: кнопки щонайменше 44×44, важливі підписи від 14 px, кнопки переносяться на другий рядок.
