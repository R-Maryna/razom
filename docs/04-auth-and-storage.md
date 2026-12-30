# Auth, OTP, Google, фото

## Email і пароль
Вхід `signInWithPassword`, реєстрація лише з поштою, підтвердження посиланням, пароль (від 8 символів) — в анкеті. Email OTP в інтерфейсі скасовано (API Supabase його технічно приймає).

- Листи (`templates/auth/`) ведуть на `/auth/confirm?token_hash=…&type=email|recovery`. Token витрачається лише POST на `/auth/confirm/verify`. У браузері, де реєструвалися чи запросили відновлення (є відповідна cookie), форма надсилається сама; деінде потрібна кнопка, тож поштові сканери посилання не псують. POST приймається тільки з нашого сайту.
- Відновлення: `/forgot-password` → лист → `/reset-password`. Позначка `razom.recovery` (10 хв) — захист інтерфейсу; у Supabase увімкнути `secure_password_change`. Після зміни пароля інші сесії завершуються.
- Відновлення не розкриває, чи є акаунт. Реєстрація залежить від налаштувань Supabase:
  - **Confirm phone увімкнено** (хмара й локально зараз): відповідь для зайнятої пошти прихована, сайт показує екран «Перевірте пошту» з блоком «Листа немає?» (вхід і відновлення). Порожні `identities` не тлумачимо.
  - Confirm phone вимкнено: Supabase відповідає `user_already_exists`, і сайт показує «Ви вже зареєстровані!» (це розкриває наявність акаунта).
- Власного пошуку акаунта за поштою немає й не додавати.
- Видалення акаунта вимагає повторного пароля (для Google — повторного входу).
- Під час реєстрації сайт задає випадковий пароль, а щойно підтверджена пошта отримує новий випадковий: чужа реєстрація на цю адресу (зокрема через API) не дає доступу. Не прибирати заміну пароля в `verify/route.ts`.
- Позначка `razom.setPassword` вказує анкеті запитати пароль; якщо її втрачено, пароль задають через «Забули пароль?».

Після сесії перевірити профіль і чинну згоду; `complete_profile` атомарно записує ім'я, населений пункт і версії.

### Сесія в Next.js
Cookies через `@supabase/ssr`: `src/lib/supabase/{client,server,proxy}.ts`, `src/proxy.ts`. Вони не HttpOnly (браузер сам звертається до бази), `Secure` — коли `NEXT_PUBLIC_APP_URL` починається з https. Відповіді сторінок — `Cache-Control: private, no-store`. Обмін PKCE-коду виконує route handler `/auth/callback`; адреса повернення після входу — лише дозволений внутрішній шлях. Деталі: `docs/nextjs/AUTH-SSR.md`.

### Налаштування
- Local/staging окремі, Auth Confirm Email увімкнено. Налаштувати SMTP на production-домен; default SMTP має обмеження для зовнішніх користувачів. Не вбудовувати SMTP credentials у frontend.
- Site URL production https://join.in.ua, точні redirect URLs (https://join.in.ua/auth/callback, http://localhost:3000/auth/callback для відповідного dev-проєкту). У production не дозволяти довільні wildcard.
- Перш ніж надсилати реальним користувачам, перевірити SPF/DKIM/DMARC із провайдером, тестові доставки і spam, rate limits, CAPTCHA/anti-abuse за потреби. Назва відправника «Разом». Не купувати SMTP чи змінювати DNS без погодження.
- Google OAuth: окремий Google Cloud OAuth client, consent branding, redirect URI з Supabase Dashboard, Client ID/secret у Supabase, login `signInWithOAuth({provider:'google', options:{redirectTo: appUrl+'/auth/callback'}})`; callback та PKCE/flow перевірити з поточною версією, не зберігати OAuth secret у client. Google button показувати тільки якщо реально налаштовано.
- Sign out; профіль, зміна email через Auth із підтвердженням; видалення акаунта з недавнім підтвердженням та погодженою політикою. Не прив'язувати облікові записи вручну за email.

## Photo
1. Користувач обирає категорію → placeholder. Фото необов'язкове. JPEG/PNG/WebP максимум 8MB. Декодувати, перевірити реальний тип, розміри, обмежити ресурси (не довіряти MIME/filename), ресайз ≤1000px, JPEG, ціль ≤1MB, без EXIF. Не приймати SVG, HTML, документи.
2. Показати локальне прев'ю, кнопку заміни/видалення; revokeObjectURL, spinner, cancel, retry. Не виводити base64 у базу чи логи.
3. Створити draft через create_event (отримати UUID). Upload до bucket `event-covers` за шляхом `<user_uuid>/<event_uuid>/<random_uuid>.jpg`, upsert false. Storage bucket обмежує тип image/jpeg та розмір 1MB; RLS перевіряє user folder та власність події. Шлях не генерується з імені файлу.
4. set_event_cover(event_id, path), сервер перевіряє наявність об'єкта та власність. Якщо upload або attach fail — залишити draft, запропонувати повторити чи продовжити без фото; прибрати orphan з його папки пізніше. Publish; success після БД.
5. Replace: upload нового, attach, тоді delete старого. Remove: set_event_cover null, тоді delete старого. На клієнті fallback placeholder при 404/error; обкладинка може бути публічно доступна за URL, попередити організатора. Для видалення акаунта/події спочатку clean covers через серверну функцію. Не дозволяти фото приватних документів.
6. Антиаб'юз до production: серверна/модераційна перевірка типу/вмісту завантажень, квоти й rate limits (клієнтські обмеження можна обійти), процедура видалення неприйнятного контенту. При необхідності використовувати приватний staging bucket і server-side publish pipeline. Чернетка SQL реалізує базові ACL, не антивірус.
