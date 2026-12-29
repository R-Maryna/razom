/** Ключі кешу спільні для сервера (попереднє завантаження) і браузера. */
export const eventKeys = {
  upcoming: ['events', 'upcoming'] as const,
  detail: (id: string, viewer: string) => ['events', 'detail', id, viewer] as const,
};
export const settlementKey = (id: string) => ['settlements', 'byId', id] as const;
