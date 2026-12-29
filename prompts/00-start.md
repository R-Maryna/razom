> **Superseded.** Промпт написаний для Vite-версії й уже відпрацьований. Повторно не виконувати; чинні контракти — `docs/nextjs/` та `docs/03-architecture.md`.

# Етап 0 — запуск проєкту
Прочитай CLAUDE.md, README.md, docs/01–06 та дизайн-еталон. Я frontend-розробниця; робимо MVP «Разом» для join.in.ua, пілот Рівне.
1. Перевір поточну папку, Git, Node/npm і відсутність конфліктів із наявними файлами. Не змінюй AquaAtlas.
2. Запропонуй структуру застосунку, етапи, залежності та команди. Ініціалізуй React + TypeScript strict + Vite в цій папці, не видаляючи надані документи. Налаштуй lint, typecheck, Vitest, базовий Playwright.
3. Додай env validation без реальних ключів, import aliases, загальні маршрути, базовий error boundary. Відокреми fixtures від майбутнього Supabase API.
4. Перевір npm run lint, npm run typecheck, npm test (один прогін), npm run build. Запусти dev сервер для локального огляду.
5. Онови docs/PROGRESS.md фактичними результатами. Не запускай інших етапів та не підключай хмарні сервіси. Дочекайся мого дозволу на 01-ui.md.
