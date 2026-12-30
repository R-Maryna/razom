import { z } from 'zod';

export const nameSchema = z.string().trim().min(2, 'Імʼя: від 2 до 40 знаків').max(40, 'Імʼя: від 2 до 40 знаків');
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email('Введіть адресу у форматі імʼя@пошта.ua'));
// Пароль не обрізаємо й не нормалізуємо. Рахуємо символи, а не UTF-16 одиниці.
export const newPasswordSchema = z.string().refine((v) => [...v].length >= 8, 'Щонайменше 8 символів');

/** Обмеження сервера: 8 символів і 72 байти (bcrypt). */
export const passwordFits = (v: string) => [...v].length >= 8 && new TextEncoder().encode(v).length <= 72;

export const consentSchema = z.boolean().refine((v) => v, 'Потрібна ваша згода');
