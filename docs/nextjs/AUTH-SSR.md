# Supabase SSR — контракт реалізації

> Вхід за email OTP скасовано: способи входу — `docs/auth/SPEC.md`. Вимоги до cookies, proxy та redirect нижче чинні.

## Environment
Після аудиту онови .env.example і локальну документацію. Не читай/виводь реальні ключі, не змінюй чинний .env без погодження. Відповідність:
```dotenv
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_LOCAL_PUBLIC_KEY
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=false
APP_SITE_URL=http://localhost:3000
APP_ALLOW_INDEXING=false
```
Назви узгодити з уже існуючим проєктом. Локальний старий anon key використовувати тільки якщо фактичний проект потребує його та це офіційно підтримується SDK. NEXT_PUBLIC_ значення вбудовуються в client build; секретні env не мають цього префікса. Secret/service_role, SMTP credentials і Google secret залишаються server-only/Edge/Supabase config. Заборонено передавати їх як props, import в client module чи public config. Не додавати привілейований ключ просто для SSR.

Перевір .gitignore: .env*, !.env.example, .next/, out/, next-env.d.ts згідно з Next convention, тестові auth state, logs, node_modules. Не комітити .env.local. Заміни import.meta.env для Vite змінних, не перейменовуй секрети на public. За відсутності runtime config — чітка dev помилка, не fake success.

## Clients and cookies
Використати офіційний Next App Router приклад з документації встановленої версії. Не копіювати застарілий @supabase/auth-helpers-nextjs.
- Browser: createBrowserClient з @supabase/ssr. Auth OTP, OAuth та RLS CRUD.
- Server: createServerClient з @supabase/ssr, await cookies(), getAll/setAll; server module позначити server-only. Request scoped. У Server Components cookies read-only, запис виконується в Route Handler/Server Action або proxy. Не ковтати помилки у справжньому writable контексті.
- Proxy: Next 16+ src/proxy.ts або proxy.ts (на рівні app); у Next <=15 middleware.ts. Використай helper з request/response cookie changes та getClaims() (або current supported verification). Після refresh повернути той самий response або перенести Set-Cookie і cache headers. Не кешувати refresh/redirect/personal responses. Для @supabase/ssr >=0.10 застосувати cache headers, які SDK дає setAll; також policy private, no-store для auth/private routes згідно з official docs. Matcher не повинен пропускати auth-protected pages. Не вставляти DB imports/бізнес-логіку без потреби. Guard повторити в кожній privileged operation, не покладатися на proxy.
- Для identity use verified getClaims() або getUser() (для актуального статусу сесії/критичних дій); профіль і consent перевіряти з БД. getSession() отримує session, але не авторизує. RLS/RPC є остаточною межею доступу. 
- Публічний read без сесії — окремий stateless anon client лише якщо необхідно; не використовувати cookie client в metadata для отримання приватних draft або admin visibility.
- Перехід із localStorage session може вимагати повторного логіну; не копіювати токени вручну. Заздалегідь повідомити власницю та перевірити sign-out і stale localStorage.

## Auth flows
1. Email OTP: signInWithOtp({email, options:{shouldCreateUser: isRegister}}), verifyOtp({email,token,type:'email'}) після перевірки SDK. Не розкривати чи існує акаунт; відсутність SMTP/OAuth у dev — документувати. OTP template/validation та resend/cooldown зберегти.
2. Google OAuth: signInWithOAuth із redirectTo на trust-configured origin /auth/callback; callback Route Handler отримує code, обмінює через exchangeCodeForSession. PKCE verifier cookie має дійти до браузера. Помилка → зрозуміла login/error state, без code/token у логах. Не створювати Google credentials у цій фазі. 
3. Redirect: allowlist same-origin шляхів із параметрами за необхідності. Reject зовнішні URL, //host, backslash, control chars, encoded ambiguous paths, auth redirect loops. Валідувати після URL parsing (origin і pathname) та не довіряти Host/X-Forwarded-Host без trusted deployment config. Безпечний fallback /. Не виконувати join автоматично після входу — відновити діалог і явне підтвердження.
4. OTP/OAuth success: перевірені credentials → profile/consent, якщо incomplete — /onboarding із безпечним returnTo; далі повернутися до початкової дії. Зміни cookies у callback/Server Action. Якщо auth виконується в Client Component, після success router.refresh/replace, щоб синхронізувати server data.
5. Logout: cleared SSR session + client query cache; server refresh; приватні сторінки недоступні назад/після reload. Дві незалежні сесії A/B — не бачать приватні дані або cookies одна одної.
6. Локальні redirect allowlist http://localhost:3000/auth/callback для відповідного dev-проєкту; старий 5173 залишити тільки поки потрібен rollback. Google upstream redirect у Google Cloud — callback Supabase, не змішувати з app callback. Не змінювати cloud Auth URLs/SMTP без дозволу. HTTPS до зовнішнього тестування.

## Required tests
Anon public read; guest create/join guard; expired token refresh; injected invalid cookie; failed OTP; incomplete consent; logout; refresh/reload; two sessions; open redirect; private response Cache-Control і no shared cached Set-Cookie; owner vs non-owner event/edit/draft; race last place RPC; private bookmarks/reports. Якщо повний local Auth не налаштований — явно blocker, не fake auth. 
