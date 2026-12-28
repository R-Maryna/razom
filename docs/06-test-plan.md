# Acceptance checklist

## Функціонально
- [ ] Анонімний перегляд каталогу й деталей; 6 demo fixtures лише dev/test.
- [ ] Пошук українською, фільтр місто/дата/категорія, скидання, pagination, empty, loading, network error.
- [ ] Guest create/join → Auth → OTP/Google → onboarding (якщо потрібен) → відновлення intent без автоматичної участі. Cancel не створює запис.
- [ ] Email OTP expired/incorrect/resend, refresh/session, redirect invalid, disabled Google, signout, profile required, consent outdated.
- [ ] Створення без фото: in-editor placeholder і картка. JPEG/PNG/WebP; прев'ю, replace/remove, reject не-image/oversize, upload failure та retry; скасування draft, orphan cleanup.
- [ ] Запис, подвійний клік, повний зал, скасування участі; організатор врахований, не записується двічі. Дві одночасні заявки на останнє місце → одна успішна.
- [ ] Мої події, історія, скасовано, власник редагує дозволене, інший не може. Guest bookmarks merge без дублікатів.
- [ ] Скарги, блокування, прихована зустріч, при зміні статусу catalog updates.
- [ ] Europe/Kyiv, DST, межі доби, weekend, 1/2/5 подій.
- [ ] Account deletion з недавньою автентифікацією, Storage cleanup, приватність; зафіксувати retention/reports за погодженою політикою.

## Доступність
360×800, 390×844, 768px, 1366px, 1920px; zoom 200%, збільшений текст, keyboard-only, VoiceOver на macOS/iOS, Safari/Chrome, Android якщо можливо. Без горизонтальної прокрутки. Контраст AA, touch >=44px; focus trap, Escape, видимий фокус, screen reader labels, помилки оголошуються. Аа зберігається. Немає залежності лише від кольору/емодзі.
Залучити хоча б 5 реальних тестувальників 55+, попросити виконати без підказок: знайти шахи завтра, зареєструватися, приєднатися, створити подію без фото, скасувати участь. Записувати успіх/час/місце труднощів з дозволом. Ціль — простота, не декоративність.

## Безпека / RLS
- [ ] Анонім не може викликати mutation RPC; API напряму, не лише route guard.
- [ ] User A не може редагувати events B, join від імені іншого, змінити owner_id/status/participant_count, capacity нижче зайнятості.
- [ ] Другий користувач не читає приватні consents/bookmarks/blocks/reports; email/phone відсутні в public profile.
- [ ] Документи згоди перевіряються, не приймається нечинна версія.
- [ ] Доступ до draft/hidden обмежено власником; заблоковані організатори приховані для блокувальника.
- [ ] Storage: upload у чужий шлях/чужу подію/не-JPEG/завеликий заборонено; attach чужого path заборонено; delete чужого й поточного cover заборонено.
- [ ] Вразливості XSS, injection, open redirect, CSP/third-party JS, abuse/rate limits; secret scan bundle/config/Git. Не записувати ключі, токени, OTP чи email у лог.
- [ ] Review усіх SECURITY DEFINER функцій, explicit grants, search_path, RLS, Security Advisor; тест із anon і двома auth users; SQL у реальній локальній БД.
- [ ] Заборонити remote destructive commands; release staging success, backup/restore, rollback, production policy docs.

## Формат результату
Claude має подати таблицю: сценарій, середовище, фактичний результат, доказ (команда/скрін/тест), обмеження. Якщо не виконано — NOT RUN, не PASS. Публічно запускати лише після виконання блокерів.
