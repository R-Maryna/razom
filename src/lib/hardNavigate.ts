/** Повне завантаження сторінки: тоді Next не перехоплює адресу у вікно. Окремий модуль — щоб підмінити в тестах. */
export function hardNavigate(url: string, replace = false) {
  if (replace) window.location.replace(url);
  else window.location.assign(url);
}
