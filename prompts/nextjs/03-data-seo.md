# Етап 3 — серверний каталог, події, settlements і SEO
Після етапу 2 прочитай ARCHITECTURE.md, product docs, design/reference та settlements/SPEC (якщо є).
1. Публічний каталог/details на Server Components там, де доречно. Public read RLS, published. Fixtures тільки test/dev, не production. Немає глобального кешу приватного. Client filters, RSVP/saved/upload/dialogs зберегти. Refresh server data та invalidate client query cache після RPC.
2. SettlementAutocomplete без редизайну: debounce, accessible combobox, same-name results, profile/event/catalog. Чинні довідник і FK зберегти. Не імпортувати КАТОТТГ/мігрувати cities, якщо це не погоджено окремо.
3. RPC/security create/update/publish/cancel/join/leave/report/cover зберегти: last slot atomic, ownership, statuses. Фото optional/placeholder, точні next/image remotePatterns; не ламай upload/storage ACL.
4. metadataBase, generateMetadata конкретної published event, canonical/OG, sitemap.ts, robots.ts; noindex auth/private/draft/staging та незапущених/порожніх міст. Не робити масові сторінки всіх settlements. URL із config, без deploy.
5. SSR public HTML містить видимий title, приватних полів немає. Перевір public deep links, 404, owner draft, filters query/back, visual parity, mobile. Звіт/PROGRESS. Зупинись.
