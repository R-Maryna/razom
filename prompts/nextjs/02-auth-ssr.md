# Етап 2 — Supabase Auth SSR
Після погодження етапу 1 прочитай AUTH-SSR.md, чинні auth docs та фактичні Supabase types/RPC. Зміни framework/auth storage, не БД.
1. @supabase/ssr плюс сумісний supabase-js. Окремі browser/request-scoped server client, version-appropriate proxy/middleware, cookies refresh та private cache policy. Офіційний sample для встановленої версії, не переносити tokens вручну.
2. VITE env → NEXT_PUBLIC_ лише для public keys/URLs; server secrets не виводити. Онови .env.example та .gitignore.
3. Мігруй email OTP, Google OAuth якщо налаштований, PKCE callback /auth/callback, signout, профіль/consent, guard і safe returnTo. Якщо OTP/OAuth ще не розроблені — реалізуй SSR фундамент і познач решту окремим етапом, якщо не погоджено додати функції. Заборонено fake session. RLS/verified claims/getUser у server mutations, не лише proxy.
4. Не змінюй cloud Auth settings, DNS, SMTP, Google credentials; локальний config тільки після дозволу. Не link/reset remote.
5. Перевір two-session isolation, reload/logout, expiry, failed auth, unsafe returnTo, incomplete profile, cookies/no-store. Якщо немає налаштувань — blockers. Онови PROGRESS. Зупинись.
