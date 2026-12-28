import { safeReturnTo } from '@/lib/returnTo';

// Адреса callback має точно збігатися з allowlist, тому returnTo не передаємо в URL.
const KEY = 'razom.oauthReturnTo';

export function writeReturnTo(returnTo: string) {
  try {
    sessionStorage.setItem(KEY, returnTo);
  } catch {
    // Без сховища після входу відкриється головна.
  }
}

export function readReturnTo() {
  try {
    return safeReturnTo(sessionStorage.getItem(KEY));
  } catch {
    return '/';
  }
}
