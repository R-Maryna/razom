import { z } from 'zod';
import { kyivLocal, kyivToUtc } from '@/lib/dates';
import { categories } from './catalog';

const text = (min: number, max: number, message: string) => z.string().trim().min(min, message).max(max, message);
const oneOf = (ids: string[], message: string) => z.string().refine((v) => ids.includes(v), message);

/** Ті самі межі, що в SQL. Сервер перевірятиме їх повторно. */
export const createEventSchema = z
  .object({
    title: text(3, 100, 'Назва: від 3 до 100 знаків'),
    categoryId: oneOf(categories.map((c) => c.id), 'Оберіть категорію'),
    date: z.string().min(1, 'Вкажіть дату'),
    time: z.string().min(1, 'Вкажіть час'),
    place: text(2, 160, 'Місце: від 2 до 160 знаків'),
    description: text(10, 1000, 'Опис: від 10 до 1000 знаків'),
    accessibilityNote: z.string().trim().max(300, 'Не більше 300 знаків'),
    capacity: z
      .string()
      .refine((v) => /^\d+$/.test(v) && Number(v) >= 2 && Number(v) <= 50, 'Кількість місць: від 2 до 50'),
  })
  .refine((v) => !v.date || !v.time || `${v.date}T${v.time}` > kyivLocal(new Date()), {
    path: ['date'],
    message: 'Дата й час мають бути в майбутньому (за Києвом)',
  })
  .refine((v) => !v.date || !v.time || kyivToUtc(v.date, v.time) !== null, {
    path: ['time'],
    message: 'Такого часу в цей день немає: годинники переводять уперед',
  });

export type CreateEventValues = z.infer<typeof createEventSchema>;
