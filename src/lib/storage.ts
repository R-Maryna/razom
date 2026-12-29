/** Для useSyncExternalStore: значення зі сховища читаємо один раз після гідрації. */
export const noSubscribe = () => () => {};

/** localStorage лише для зручностей пристрою; недоступне сховище не ламає сторінку. */
export function readStored(key: string): unknown {
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? 'null') as unknown;
  } catch {
    return null;
  }
}

export function writeStored(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Приватний режим або переповнене сховище: налаштування просто не запам'ятається.
  }
}
