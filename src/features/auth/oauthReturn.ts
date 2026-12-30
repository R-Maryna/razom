/**
 * Адреса callback має точно збігатися з allowlist, тому returnTo не передаємо в URL,
 * а кладемо в коротку cookie: її прочитає callback на сервері.
 */
export const RETURN_COOKIE = 'razom.oauthReturnTo';

export function writeReturnTo(returnTo: string, maxAge = 600) {
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  // Lax: cookie надсилається, коли Google повертає людину на сайт.
  document.cookie = `${RETURN_COOKIE}=${encodeURIComponent(returnTo)}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
}
