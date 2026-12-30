# Acceptance checklist — міграція, не release
## Safe start
- [ ] Git status/branch; clean worktree або погоджений checkpoint. Не reset/clean/stash/force push, не commit чужих змін.
- [ ] Baseline scripts, routes, screenshots, existing errors. Після згоди migration/nextjs, не overwrite main.
- [ ] Stable compatible dependencies + lockfile; no mass audit fix --force.
- [ ] No Vercel/DNS/SSL/production changes; local DB only. No remote reset.

## Technical acceptance
| Перевірка | Критерій |
|---|---|
| lint | ESLint проєкту, не застаріла next lint |
| typecheck | generated Next route types за потреби + tsc strict |
| unit/e2e | Vitest/Playwright, один прогін; browser unavailable = blocked |
| build/start | next build та next start, no TS error bypass; separate local port або stop dev |
| Git/env | збережені бізнес-логіка, SQL/RLS/assets; .env.example placeholders; немає секретів у diff/bundle |
| routes | deep links, reload, back/forward, 404; no SPA fallback |
| server/client | приватний код не в client bundle; без window/localStorage у server render |
| UI | фото/fallback/preview, адаптивність, hydration, accessibility |
| performance | без дублювання query; sequential tests on Mac |

## Regression matrix (перевір існуючі функції, не видавай неіснуючі за готові)
- Guest: публічний каталог, категорії, фільтри, місце, detail без login; create/RSVP guard і explicit confirmation після повернення.
- Auth: verified email, OTP errors, Google/PKCE, onboarding consent, refresh, logout, invalid/expired cookie, back/reload, дві browser contexts. Немає витоку приватного через RSC, metadata, shared cache. No-store Set-Cookie, safe returnTo, trusted host.
- Settlement: Рівне місто/села, typo/apostrophe, stale response, keyboard/mobile, inactive/not launched; server enforcement.
- Event: optional cover, upload error, create draft/publish, join/leave, cancel, edit owner-only; parallel last slot, reports/bookmarks/blocks. RLS/ACL через API. Launch blockers (race attach/delete, server validation upload, moderation, account deletion) не вважати усуненими framework migration.
- UX: 320/390/768/1440 px, 200% zoom, tab/focus, українські тексти, слоган/палітра, touch >=44 px, loading/error/empty.
- SEO: title/OG/canonical конкретної published події; sitemap excludes private/cancelled/hidden/past/inactive, staging noindex. Owner draft не потрапляє в public metadata; robots не auth.
- Test infrastructure/credentials unavailable — чесно blocked, не passed.

## Rollback до погодженого merge
1. Зупини Next dev/start. Збережи зміни migration branch (commit лише погоджених файлів, status). Не очищай user changes.
2. Якщо clean worktree — переключися на baseline branch із аудиту (не обов'язково main). Dirty — зупинись і запитай.
3. Встанови залежності за lockfile гілки (npm ci тільки після згоди у потрібній папці); віднови назви env локально без секретів у Git. Старі локальні redirects якщо залишились; за потреби повторний логін. Запусти baseline scripts.
4. БД не потребує rollback саме через framework migration; якщо окремі зміни БД знадобляться, це інший versioned migration/rollback і дозвіл. Не remote reset.
5. Успішні тести → покажи diff та acceptance owner; merge лише після явної згоди. Не видаляй гілку/історію чи upstream. No Vercel/DNS.
