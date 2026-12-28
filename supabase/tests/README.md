# Перевірки БД
Усі тести на новому локальному Supabase, не на AquaAtlas чи production. Після local reset виконай SQL-assertions через psql з ЛОКАЛЬНИМ DB URL:
```bash
psql "$LOCAL_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/manual-schema-checks.sql
```
Це статичні перевірки розгорнутої схеми, не заміна RLS/integration. Claude має реалізувати автоматизований тест із supabase-js, використовуючи локальні ключі та admin API для створення email-confirmed test users. Створити нового anon client і окремий client на кожного користувача; не передавати service role клієнтам.
- anon: бачить published, не draft, не participants/reports/consents; RPC create/join denied.
- A/B/C: підтверджений email без профілю не може створити/приєднатися; після complete_profile може. Неправильна версія згоди відхилена.
- A створює draft. B не може прочитати, відредагувати, publish, discard, cancel або attach cover A. Публікація без фото дозволена.
- A публікує capacity 2 (організатор уже врахований). Promise.allSettled/parallel requests B і C: лише один запис, count 2; повторна заявка переможця idempotent, duplicate немає. Leave, повторний join, capacity below count denied.
- B не читає/змінює bookmarks, consent, report C; spoofed user_id denied. Організатор бачить своїх учасників. Чужі public profile не містять email/phone.
- Upload jpg <=1 MiB у правильний шлях; чужий шлях, чужа подія, overlimit/MIME denied; перевір MIME spoofing та server-side validation як окремий launch gate. Attach nonexistent/foreign cover denied. Delete attached cover denied; після detach можна видалити. Перевір паралельний attach/delete і виправ гонку на сервері, якщо виявлена.
- Cancel блокує join; hidden недоступний стороннім. Block відхиляє join з обох напрямів; публічний каталог залишається публічним.
- Delete account через admin flow з очищенням Storage: participant_count коректний, orphan files відсутні.
- Після кожного тесту очищати лише створені тестові дані. Не друкувати секрети/JWT. Немає реальних email або фото.
