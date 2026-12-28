// ДЕМОДАНІ лише для ЛОКАЛЬНОЇ бази: вигадані організатори та зустрічі. Повторний запуск замінює їх.
import { execFileSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';

const output = execFileSync('supabase', ['status', '-o', 'env'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const value = (name) => output.match(new RegExp(`^${name}="?(.*?)"?$`, 'm'))?.[1];
const url = value('API_URL');
if (!url || !['127.0.0.1', 'localhost'].includes(new URL(url).hostname)) {
  throw new Error('Лише для запущеного локального Supabase: npm run db:start');
}
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, value('SERVICE_ROLE_KEY'), options);
const check = ({ data, error }) => {
  if (error) throw new Error(error.message);
  return data;
};

const people = [
  ['Андрій', 'sport', 'Ранкова пробіжка в Гідропарку', 'Гідропарк', 1, 9, 'Легкі 7 км у дружній компанії. Вітаємо бігунів будь-якого рівня.', 14],
  ['Олена', 'coffee', 'Кава та нові знайомства', 'Центр міста', 1, 11, 'Зустрінемося за кавою, познайомимося й поговоримо про все на світі.', 10],
  ['Петро', 'games', 'Карти, шахи та хороша компанія', 'Бібліотека', 2, 14, 'Зустріч для всіх любителів настільних ігор. Вік не має значення.', 8],
  ['Ірина', 'culture', 'Книжковий клуб за чаєм', 'Обласна бібліотека', 2, 16, 'Обговоримо книжки, які залишили слід, і поділимося рекомендаціями.', 12],
  ['Марія', 'pets', 'Прогулянка з хвостиками', 'Парк Шевченка', 3, 12, 'Беремо собак і вирушаємо на неспішну прогулянку в парку.', 10],
  ['Наталя', 'creative', 'Гончарство: творимо руками', 'Творча майстерня', 3, 15, 'Творча зустріч для тих, хто хоче спробувати щось нове.', 8],
];

const { users } = check(await admin.auth.admin.listUsers({ perPage: 1000 }));
for (const user of users.filter((u) => /^seed-\d+@example\.test$/.test(u.email ?? ''))) {
  check(await admin.auth.admin.deleteUser(user.id));
}

for (const [index, [name, category, title, place, days, hour, description, capacity]] of people.entries()) {
  const email = `seed-${index}@example.test`;
  const link = check(await admin.auth.admin.generateLink({ type: 'magiclink', email }));
  const client = createClient(url, value('ANON_KEY'), options);
  check(await client.auth.verifyOtp({ email, token: link.properties.email_otp, type: 'email' }));
  check(await client.rpc('complete_profile', { p_display_name: name, p_settlement_id: 'UA56060470010041018', p_terms_version: 'v1-draft', p_privacy_version: 'v1-draft' }));
  const start = new Date();
  start.setDate(start.getDate() + days);
  start.setHours(hour, 0, 0, 0);
  const id = check(await client.rpc('create_event', {
    p_settlement_id: 'UA56060470010041018', p_category_id: category, p_title: title, p_description: description,
    p_place: place, p_starts_at: start.toISOString(), p_capacity: capacity,
  }));
  check(await client.rpc('publish_event', { p_event_id: id }));
}
console.log(`Додано ${people.length} демозустрічей у локальну базу (без фото).`);
