# Налаштування сервісів (після окремого дозволу)
Поки розробляємо локально. Немає production secrets, не змінювати HOSTiQ/DNS, billing, cloud auth settings, Vercel. Не торкатися AquaAtlas. Не вмикати кнопки провайдерів у production, поки вони не налаштовані та протестовані.
## Supabase
Authentication > Providers: Email/password on, confirm email=true, min password length=8; налаштувати rate limits і CAPTCHA. Phone confirmation on після перевірки SMS provider. Google on після налаштування Google client. Anonymous auth не потрібен. URL Configuration: localhost:3000 та точні дозволені callbacks для dev, майбутній https://join.in.ua — після розгортання. Не дозволяти wildcard production redirects. Усі secret keys лишаються Supabase/server-only, не NEXT_PUBLIC.
## Google OAuth
Google Cloud Console → окремий проект/Google Auth Platform для Razom. Branding: «Разом», підтримка, website/homepage, privacy/terms, authorized domains за вимогами Google. OAuth Client type Web application. Authorized redirect URI — точний Supabase callback, який показує dashboard (типово https://<project-ref>.supabase.co/auth/v1/callback), не /auth/callback застосунку. В Supabase Google provider внести client ID/secret у dashboard. У dev режимі дозволені test users, не видавати тестовий режим за public rollout. App callback /auth/callback окремо в Supabase redirect allowlist. scopes identity only, consent/verification за актуальними вимогами. Google official colored asset: https://developers.google.com/identity/branding-guidelines — завантажити approved asset, не використовувати demo SVG як підтверджений офіційний файл.
## Email/Resend
Supabase default SMTP обмежений: не підходить зовнішнім користувачам без custom SMTP. Для локального тесту email confirmation/recovery використовуй Supabase local mail catcher. Для production запропоновано Resend (підтвердити поточні ціни/ліміти перед вибором). Завести sending domain (можна окремий піддомен), перевірити DNS SPF/DKIM/DMARC, From «Разом», SMTP credentials лише в Supabase dashboard. Не купувати поштову скриньку HOSTiQ, якщо не потрібна; sender domain та support mailbox — різні задачі. Не змінювати MX чи чинні email записи без перевірки. Вимкнути click tracking у verification links, перевірити email delivery/recovery links, expiry, resend, abuse limits. Templates у templates/auth — адаптувати до актуальної офіційної Supabase SSR link схеми, не активувати до тестування.
## Phone/SMS
Supabase підтримує Twilio Verify (пропонований), Twilio Messaging, Vonage, MessageBird. Не обирати і не купувати автоматично. Спочатку перевірити доставку на українські оператори, фактичні per verification/SMS тарифи, sender/regulatory requirements, бюджети. Для release вмикати тільки після тестів. Rate limits на send і verify, CAPTCHA на flows, cooldown після запиту (за config; не вигадувати термін), обмежені destination countries (UA для пілоту), spend alerts, моніторинг аномалій, не логувати OTP. Test numbers із fixed codes підтримуються в локальній Auth конфігурації — лише локально, credentials placeholder якщо дозволяє version; не комітити реальні номери/коди, не дозволити test numbers у prod. 
## Офіційні джерела
- https://supabase.com/docs/guides/auth/passwords
- https://supabase.com/docs/guides/auth/auth-email-templates
- https://supabase.com/docs/guides/auth/auth-smtp
- https://supabase.com/docs/guides/auth/social-sign-in/auth-google
- https://developers.google.com/identity/branding-guidelines
- https://supabase.com/docs/guides/auth/phone-login
- https://supabase.com/docs/guides/auth/testing-auth-flows
- https://supabase.com/docs/guides/auth/auth-identity-linking
- https://supabase.com/docs/guides/auth/server-side/creating-a-client
- https://supabase.com/docs/guides/auth/server-side/advanced-guide
- https://supabase.com/docs/guides/auth/password-security
