import type { EventSummary } from '../types';

/** ДЕМОДАНІ з погодженого макета, лише для dev/test. Події та люди вигадані. */
function inDays(days: number, utcHour: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  date.setUTCHours(utcHour, 0, 0, 0);
  return date.toISOString();
}

const demo = { cityId: 'rivne', coverPath: null, status: 'published' } as const;

export const demoEvents: EventSummary[] = [
  { ...demo, id: 'demo-2', title: 'Ранкова пробіжка в Гідропарку', categoryId: 'sport', place: 'Гідропарк', startsAt: inDays(1, 7), description: 'Легкі 7 км у дружній компанії. Вітаємо бігунів будь-якого рівня.', participantCount: 6, capacity: 14, organizerName: 'Андрій' },
  { ...demo, id: 'demo-1', title: 'Кава та нові знайомства', categoryId: 'coffee', place: 'Центр міста', startsAt: inDays(1, 9), description: 'Зустрінемося за кавою, познайомимося й поговоримо про все на світі.', participantCount: 5, capacity: 10, organizerName: 'Олена' },
  { ...demo, id: 'demo-3', title: 'Карти, шахи та хороша компанія', categoryId: 'games', place: 'Бібліотека', startsAt: inDays(2, 12), description: 'Зустріч для всіх любителів настільних ігор. Вік не має значення.', participantCount: 3, capacity: 8, organizerName: 'Петро' },
  { ...demo, id: 'demo-4', title: 'Книжковий клуб за чаєм', categoryId: 'culture', place: 'Обласна бібліотека', startsAt: inDays(2, 14), description: 'Обговоримо книжки, які залишили слід, і поділимося рекомендаціями.', participantCount: 7, capacity: 12, organizerName: 'Ірина' },
  { ...demo, id: 'demo-5', title: 'Прогулянка з хвостиками', categoryId: 'pets', place: 'Парк Шевченка', startsAt: inDays(3, 10), description: 'Беремо собак і вирушаємо на неспішну прогулянку в парку.', participantCount: 4, capacity: 10, organizerName: 'Марія' },
  { ...demo, id: 'demo-6', title: 'Гончарство: творимо руками', categoryId: 'creative', place: 'Творча майстерня', startsAt: inDays(3, 13), description: 'Творча зустріч для тих, хто хоче спробувати щось нове.', participantCount: 4, capacity: 8, organizerName: 'Наталя' },
];
