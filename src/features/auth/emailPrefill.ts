/**
 * Переносить лише пошту (ніколи не пароль) між формами реєстрації, входу й відновлення.
 * Не в адресі; одна вкладка; читається один раз.
 */
const KEY = 'razom.emailPrefill';

export function keepEmail(email: string) {
  try {
    window.sessionStorage.setItem(KEY, email);
  } catch {
    // Без сховища людина просто введе пошту ще раз.
  }
}

export function takeEmail(): string {
  try {
    const email = window.sessionStorage.getItem(KEY) ?? '';
    window.sessionStorage.removeItem(KEY);
    return email;
  } catch {
    return '';
  }
}
