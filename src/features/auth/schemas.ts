import { z } from 'zod';

export const nameSchema = z.string().trim().min(2, 'Імʼя: від 2 до 40 знаків').max(40, 'Імʼя: від 2 до 40 знаків');
export const consentSchema = z.boolean().refine((v) => v, 'Потрібна ваша згода');
