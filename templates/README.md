# Шаблони
- otp-email.html: тема «Код підтвердження — Разом». Використати для Confirm signup і Magic link/OTP у Supabase Auth; перевірити тестове надсилання. Не копіювати SMTP secrets у проект.
- ../.env.example: замінити значення тільки в .env.local. Публічний publishable key допускається в клієнті; роль service_role ніколи.
- Apache/Nginx fallback: див. docs/05-launch.md. Конфігурацію застосовувати лише після перевірки типу хостингу.
