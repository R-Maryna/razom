/**
 * Позначка «людина прийшла за посиланням відновлення»: id користувача на 10 хвилин.
 * Це захист інтерфейсу, а не межа безпеки: сам пароль змінює Supabase для чинної сесії.
 */
export const RECOVERY_COOKIE = 'razom.recovery';

export function clearRecovery() {
  document.cookie = `${RECOVERY_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
}
