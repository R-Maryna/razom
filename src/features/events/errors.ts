const messages = {
  AUTH_REQUIRED: 'Увійдіть, щоб продовжити.',
  PROFILE_REQUIRED: 'Спершу заповніть профіль і підтвердьте чинні умови.',
  EVENT_FULL: 'На жаль, вільних місць уже немає.',
  EVENT_NOT_AVAILABLE: 'Ця зустріч більше недоступна для такої дії.',
  EVENT_HAS_PARTICIPANTS: 'Уже є учасники: населений пункт, категорію, місце й час змінити не можна.',
  FORBIDDEN: 'Це може зробити лише організатор.',
  IS_ORGANIZER: 'Ви організатор цієї зустрічі.',
  INVALID_DATE: 'Дата й час мають бути в майбутньому.',
  TOO_MANY: 'Забагато дій за добу. Спробуйте завтра.',
  INVALID_SETTLEMENT: 'У цьому населеному пункті зустрічі поки недоступні.',
  INVALID_CAPACITY: 'Місць не може бути менше, ніж уже записалося людей.',
  INVALID_COVER: 'Не вдалося прикріпити фото. Спробуйте ще раз.',
  UPLOAD_FAILED: 'Не вдалося завантажити фото.',
  UNAVAILABLE: 'Ця дія зараз не підключена.',
  UNKNOWN: 'Не вдалося виконати дію. Перевірте з’єднання та спробуйте ще раз.',
};

export type EventsFailureCode = keyof typeof messages;

export class EventsFailure extends Error {
  constructor(readonly code: EventsFailureCode) {
    super(code);
  }
}

/** Відповідь RPC → відомий код. Текст помилки БД користувачу не показуємо. */
export const toFailure = (message: string) =>
  new EventsFailure(message in messages ? (message as EventsFailureCode) : 'UNKNOWN');

export const eventMessage = (error: unknown) => messages[error instanceof EventsFailure ? error.code : 'UNKNOWN'];
