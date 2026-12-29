# Цільова архітектура Next.js (після аудиту)

Зберігати чинну структуру features/ і компоненти на місці, якщо перейменування не потрібне. Нижче рекомендована схема, не наказ переписати все. Route groups опціональні; URL користувачів не змінювати без причини.

```
src/
  app/
    layout.tsx               # <html lang="uk">, globals, wrappers
    page.tsx                 # каталог, public data server + filters client
    loading.tsx
    error.tsx                # client boundary
    not-found.tsx
    events/
      [id]/page.tsx          # public metadata + details
      [id]/edit/page.tsx     # server guard + editor client
      new/page.tsx
    cities/[slug]/page.tsx   # лише опубліковані міста, якщо потрібно
    login/page.tsx
    register/page.tsx
    auth/callback/route.ts   # OAuth PKCE code exchange
    onboarding/page.tsx
    profile/page.tsx
    my-events/page.tsx
    saved/page.tsx
    terms/page.tsx
    privacy/page.tsx
    safety/page.tsx
    contact/page.tsx
    robots.ts
    sitemap.ts
  components/
  features/                   # існуючі доменні компоненти, адаптери і тести
  lib/
    supabase/
      client.ts               # browser only
      server.ts               # request scope, server-only
      proxy.ts                # refresh helper
      public.ts               # stateless anon read, коли справді потрібно
    auth/
      guards.ts
      return-to.ts
    env/
    date/
  styles/
  types/database.generated.ts
  proxy.ts                    # версійно правильна file convention
public/
supabase/
design/
docs/
prompts/
next.config.ts
eslint.config.mjs
tsconfig.json
package.json
package-lock.json
.env.example
CLAUDE.md
```

Якщо проект використовує app/ без src, залишити app/ та proxy.ts у корені. Не створювати обидві структури. app/layout.tsx — Server Component. Provider з TanStack Query/режимом Аа — маленька client boundary; QueryClient ізольований по сесіях, очистити при sign-out або account switch. Не тримати серверні клієнти або токени у глобальному singleton. 

## Маршрути (перевір існуючі перед змінами)

| React Router | Next App Router |
|---|---|
| / | app/page.tsx |
| /events/:id | app/events/[id]/page.tsx |
| /events/new | app/events/new/page.tsx |
| /events/:id/edit | app/events/[id]/edit/page.tsx |
| /login, /register | app/login/page.tsx, app/register/page.tsx |
| /auth/callback | app/auth/callback/route.ts |
| /onboarding | app/onboarding/page.tsx |
| /profile, /saved, /my-events | відповідні page.tsx |
| /terms, /privacy, /safety, /contact | відповідні page.tsx |
| catchall / 404 | app/not-found.tsx |

Замінити Link/useNavigate/useLocation/useParams на версійно сумісні next/link, next/navigation, props params/searchParams. В актуальному App Router params/searchParams — Promise; у server pages await. Не залишати browser router всередині цільової архітектури. Не використовувати window/localStorage у render/server. Для browser-only lib client boundary та dynamic import без SSR лише коли потрібно. Виправити гідрацію; initial server/client output має збігатися. Preserve URL query і history back/forward; forms/draft state при auth redirect не втрачати (чутливі дані не класти в URL).

## Дані та UI
- Початково публічний каталог/деталі рендерити на server із live даними Supabase. Не глобальне кешування на старті. Для сторінок з cookies/private data явно перевірити конфігурацію dynamic/no-store на встановленій версії, включно з Next Cache Components, HTTP/CDN. Cache тільки явно ізольований публічний контент.
- Public metadata, sitemap і catalog public dataset: використовувати stateless anon client або RLS-public-safe query з прямим фільтром status='published'; не використовувати service key. Власник може переглянути draft виключно через окремий authenticated path, noindex.
- User-specific joins/bookmarks/profile/policies — authenticated server read або browser client RLS. Після мутації через RPC оновити дані: query invalidation + router.refresh для server data, revalidatePath лише якщо застосовано cache. Не повідомляти success до RPC confirmation. Не кешувати результати авторизації між користувачами.
- Client components: SettlementAutocomplete з debounce 250–300 ms, search filters, OTP/Google controls, event edit/create, photo preview, join/bookmark, dialog etc. Server Components: layout, public list/details shell, metadata, static legal pages (draft legal не публікувати).
- Географія: якщо таблиця settlements вже існує, використовувати її поля та FK; якщо все ще cities — не перетворювати в рамках framework migration без явного scope. Не завантажувати всі 30 тис. населених пунктів у JS. Унікальний код КАТОТТГ, дублікати назв, стабільний ID, status is_active/is_launched. Маршрут /cities/[slug] тільки зі стабільним унікальним slug/ідентифікатором (не name). Не індексувати порожні міста масово.
- Next/Image: спочатку зберегти візуальний результат. При переході додати width/height або fill + sizes та точний remotePatterns для підтвердженого Supabase host + bucket path. Не wildcard на всі домени. Fallback категорії при відсутньому/помилковому зображенні. Погоджений UX завантаження і Storage ACL без змін; next/image не є засобом валідації upload.
- Час: UTC в БД, Europe/Kyiv для відображення і меж пошуку; уникати hydration mismatch від Date.now(), random, timezone differences.

## SEO та deploy (локально)
metadataBase з перевіреного APP_SITE_URL (локально http://localhost:3000, production https://join.in.ua). generateMetadata для конкретної published зустрічі: заголовок+місто, короткий опис, canonical, cover або approved placeholder; без email/телефону, даних чернетки. Не створювати fake fixture events у sitemap. Існуючі published public detail deep links відкриваються після reload. sitemap.ts — тільки indexable public published майбутні зустрічі та змістовні запущені міста; приватні, приховані, скасовані, прострочені виключити. Private/staging robots noindex (robots.txt не заміна access control); production indexation only після явного погодження. 
Локальний production build/start; не додавати output: export, Vercel-залежності або SPA fallback. Домен/хостинг не змінювати. Не копіювати dist через FTP. 
