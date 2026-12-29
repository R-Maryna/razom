/** Next віддає імпорт картинки як обʼєкт, Vitest — як рядок. */
export const assetUrl = (asset: string | { src: string }) => (typeof asset === 'string' ? asset : asset.src);
