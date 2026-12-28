export const MAX_SOURCE_BYTES = 8 * 1024 * 1024;
export const MAX_RESULT_BYTES = 1024 * 1024;
const MAX_SIDE = 1000;
const MAX_SOURCE_PIXELS = 50_000_000;

export class CoverError extends Error {}

/** Тип визначаємо за вмістом файлу, а не за назвою чи заявленим MIME. */
export function sniffImageType(bytes: Uint8Array): 'jpeg' | 'png' | 'webp' | null {
  const has = (offset: number, signature: number[]) => signature.every((b, i) => bytes[offset + i] === b);
  if (has(0, [0xff, 0xd8, 0xff])) return 'jpeg';
  if (has(0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
  if (has(0, [0x52, 0x49, 0x46, 0x46]) && has(8, [0x57, 0x45, 0x42, 0x50])) return 'webp';
  return null;
}

export async function assertSupportedImage(file: Blob): Promise<void> {
  if (file.size > MAX_SOURCE_BYTES) throw new CoverError('Фото завелике. Оберіть файл до 8 МБ.');
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (!sniffImageType(head)) throw new CoverError('Оберіть фото у форматі JPEG, PNG або WebP.');
}

const toJpeg = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));

/** Зменшує до 1000 px і перекодовує в JPEG, що також прибирає EXIF. */
export async function processCover(file: File): Promise<Blob> {
  await assertSupportedImage(file);
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new CoverError('Не вдалося відкрити фото. Спробуйте інший файл.');
  }
  try {
    if (bitmap.width * bitmap.height > MAX_SOURCE_PIXELS) {
      throw new CoverError('Фото має завеликі розміри. Оберіть менше.');
    }
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new CoverError('Не вдалося обробити фото.');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.82, 0.7, 0.55]) {
      const blob = await toJpeg(canvas, quality);
      if (blob && blob.size <= MAX_RESULT_BYTES) return blob;
    }
    throw new CoverError('Не вдалося стиснути фото. Оберіть інше.');
  } finally {
    bitmap.close();
  }
}
