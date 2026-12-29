> **Superseded.** Промпт написаний для Vite-версії й уже відпрацьований. Повторно не виконувати; чинні контракти — `docs/nextjs/` та `docs/03-architecture.md`.

# Етап 6 — staging та запуск
Прочитай docs/05-launch.md. Підготуй checklist для join.in.ua, не змінюй хостинг/DNS/Supabase без моєї згоди.
- Уточни тип хостингу, шлях document root, HTTPS, SPA fallback, build & upload. Створи staging або preview з noindex, перевір маршрути після reload.
- Підготуй новий ізольований Supabase cloud project; тільки після дозволу застосуй перевірені міграції. Задай Site URL/redirects, SMTP з SPF/DKIM/DMARC за інструкцією провайдера, Google OAuth, env тільки з publishable key. Додай секрети серверних функцій окремо.
- Перевір HTTPS, email OTP, Google OAuth, join/leave, фото, видалення акаунту, модерацію, ліміти, policy versions, backup та rollback. Перевір SEO/OG та SPA обмеження; запропонуй пререндеринг за потреби.
- Не запускай реальних запрошень, рекламу, платежі, DNS або публічний production без окремого підтвердження. Віддай інструкцію deployment/rollback та список блокерів.
