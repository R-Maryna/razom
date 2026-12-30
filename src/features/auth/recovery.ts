/**
 * Позначка «людина прийшла за посиланням відновлення»: id користувача на 10 хвилин.
 * Це захист інтерфейсу, а не межа безпеки: сам пароль змінює Supabase для чинної сесії.
 */
export const RECOVERY_COOKIE = 'razom.recovery';

export function clearRecovery() {
  document.cookie = `${RECOVERY_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
}

/**
 * Після підтвердження пошти пароль ще не задано: анкета його запитає. Значення — id користувача.
 * Це лише підказка інтерфейсу; без неї пароль задають через «Забули пароль?».
 */
export const PASSWORD_PENDING_COOKIE = 'razom.setPassword';
