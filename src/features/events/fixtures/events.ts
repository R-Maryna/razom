import { addDays, kyivDay, kyivLocal } from '@/lib/dates';
import type { EventSummary } from '../types';
import books from './covers/books.webp';
import cards from './covers/cards.webp';
import coffee from './covers/coffee.webp';
import dogs from './covers/dogs.webp';
import pottery from './covers/pottery.webp';
import run from './covers/run.webp';

/** ДЕМОДАНІ з погодженого макета, лише для dev/test. Події та люди вигадані. */
export function kyivAt(days: number, time: string): string {
  const wanted = `${addDays(kyivDay(new Date()), days)}T${time}`;
  const guess = new Date(`${wanted}:00Z`);
  const offset = new Date(`${kyivLocal(guess)}:00Z`).getTime() - guess.getTime();
  return new Date(guess.getTime() - offset).toISOString();
}

const demo = { cityId: 'rivne', status: 'published', accessibilityNote: null } as const;

export const demoEvents: EventSummary[] = [
  { ...demo, id: 'demo-2', coverPath: run, title: 'Ранкова пробіжка в Гідропарку', categoryId: 'sport', place: 'Гідропарк', startsAt: kyivAt(1, '09:00'), description: 'Легкі 7 км у дружній компанії. Вітаємо бігунів будь-якого рівня.', participantCount: 6, capacity: 14, organizerName: 'Андрій' },
  { ...demo, id: 'demo-1', coverPath: coffee, title: 'Кава та нові знайомства', categoryId: 'coffee', place: 'Центр міста', startsAt: kyivAt(1, '11:00'), description: 'Зустрінемося за кавою, познайомимося й поговоримо про все на світі.', participantCount: 5, capacity: 10, organizerName: 'Олена' },
  { ...demo, id: 'demo-3', coverPath: cards, title: 'Карти, шахи та хороша компанія', categoryId: 'games', place: 'Бібліотека', startsAt: kyivAt(2, '14:00'), description: 'Зустріч для всіх любителів настільних ігор. Вік не має значення.', participantCount: 3, capacity: 8, organizerName: 'Петро', accessibilityNote: 'Вхід без сходів.' },
  { ...demo, id: 'demo-4', coverPath: books, title: 'Книжковий клуб за чаєм', categoryId: 'culture', place: 'Обласна бібліотека', startsAt: kyivAt(2, '16:30'), description: 'Обговоримо книжки, які залишили слід, і поділимося рекомендаціями.', participantCount: 7, capacity: 12, organizerName: 'Ірина' },
  { ...demo, id: 'demo-5', coverPath: dogs, title: 'Прогулянка з хвостиками', categoryId: 'pets', place: 'Парк Шевченка', startsAt: kyivAt(3, '12:00'), description: 'Беремо собак і вирушаємо на неспішну прогулянку в парку.', participantCount: 4, capacity: 10, organizerName: 'Марія' },
  { ...demo, id: 'demo-6', coverPath: pottery, title: 'Гончарство: творимо руками', categoryId: 'creative', place: 'Творча майстерня', startsAt: kyivAt(3, '15:00'), description: 'Творча зустріч для тих, хто хоче спробувати щось нове.', participantCount: 4, capacity: 8, organizerName: 'Наталя' },
  // Стани «місць немає» та «скасовано», без фото — із заставкою категорії.
  { ...demo, id: 'demo-full', coverPath: null, title: 'Вечірня прогулянка набережною', categoryId: 'walk', place: 'Набережна', startsAt: kyivAt(5, '18:00'), description: 'Неспішно прогуляємося та поспілкуємося дорогою.', participantCount: 6, capacity: 6, organizerName: 'Олег' },
  { ...demo, id: 'demo-cancelled', coverPath: null, status: 'cancelled', title: 'Співаємо разом', categoryId: 'other', place: 'Міський парк', startsAt: kyivAt(4, '17:00'), description: 'Збираємося поспівати знайомих пісень.', participantCount: 2, capacity: 15, organizerName: 'Віра' },
];
