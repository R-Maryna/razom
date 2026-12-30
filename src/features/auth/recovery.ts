/**
 * Позначка «людина прийшла за посиланням відновлення»: id користувача на 10 хвилин.
 * Це захист інтерфейсу, а не межа безпеки: сам пароль змінює Supabase для чинної сесії.
 */
export const RECOVERY_COOKIE = 'razom.recovery';

/** Відновлення запросили в цьому браузері: лист можна відкрити без додаткової кнопки. */
export const RESET_REQUESTED_COOKIE = 'razom.resetRequested';

export function markResetRequested() {
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${RESET_REQUESTED_COOKIE}=1; Path=/; Max-Age=3600; SameSite=Lax${secure}`;
}

export function clearRecovery() {
  document.cookie = `${RECOVERY_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
}

/**
 * Після підтвердження пошти пароль ще не задано: анкета його запитає. Значення — id користувача.
 * Це лише підказка інтерфейсу; без неї пароль задають через «Забули пароль?».
 */
export const PASSWORD_PENDING_COOKIE = 'razom.setPassword';
