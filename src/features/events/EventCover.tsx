import { useState } from 'react';
import { findCategory } from './catalog';

/** Обкладинка декоративна: назва зустрічі поруч. Без фото або при помилці — заставка категорії. */
export function EventCover({ src, categoryId, className }: { src: string | null; categoryId: string; className: string }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const category = findCategory(categoryId);

  if (src && src !== failedSrc) {
    return (
      <div className={`${className} cover`}>
        <img src={src} alt="" loading="lazy" onError={() => setFailedSrc(src)} />
      </div>
    );
  }
  return (
    <div className={`${className} cover category-placeholder`}>
      <span className="placeholder-icon" aria-hidden="true">
        {category?.icon ?? '✳'}
      </span>
      <span className="placeholder-label">{category?.name ?? 'Зустріч'}</span>
    </div>
  );
}
