/** Адреси, які при переході всередині сайту відкриваються вікном (див. app/@modal). */
const FRAMED = /^\/(?:login|register|forgot-password|onboarding|events\/[^/]+(?:\/edit)?)$/;
export const isFramed = (url: string) => FRAMED.test(url.split(/[?#]/)[0]!);
