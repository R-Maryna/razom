const allowed = [
  /^\/$/,
  /^\/saved$/,
  /^\/my-events$/,
  /^\/profile$/,
  /^\/events\/new$/,
  /^\/events\/[A-Za-z0-9-]+(\/edit)?$/,
  /^\/oauth\/consent\?authorization_id=[A-Za-z0-9-]+$/,
];

/** Повертаємо лише на відомі внутрішні маршрути, щоб не було open redirect. */
export function safeReturnTo(value: string | null): string {
  return value && allowed.some((pattern) => pattern.test(value)) ? value : '/';
}
