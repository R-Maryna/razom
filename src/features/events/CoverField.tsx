import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { CoverError, processCover } from '@/lib/image';
import { EventCover } from './EventCover';

/** undefined — фото не змінювали; null — прибрали; Blob — нове. */
export type PhotoChange = Blob | null | undefined;

export function CoverField({ categoryId, initialUrl = null, onChange, onBusy, process = processCover }: {
  categoryId: string;
  initialUrl?: string | null;
  onChange?: (photo: PhotoChange) => void;
  onBusy?: (busy: boolean) => void;
  process?: typeof processCover;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const [removed, setRemoved] = useState(false);
  const [busy, setBusyState] = useState(false);
  const [error, setError] = useState('');
  const revision = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const url = preview ?? (removed ? null : initialUrl);
  const setBusy = (value: boolean) => {
    setBusyState(value);
    onBusy?.(value);
  };

  // Звільняємо object URL після заміни, видалення чи закриття форми.
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const current = ++revision.current;
    setBusy(true);
    setError('');
    try {
      const blob = await process(file);
      if (current !== revision.current) return;
      setPreview(URL.createObjectURL(blob));
      setRemoved(false);
      onChange?.(blob);
    } catch (e) {
      if (current === revision.current) setError(e instanceof CoverError ? e.message : 'Не вдалося обробити фото.');
    } finally {
      if (current === revision.current) setBusy(false);
    }
  };

  const remove = () => {
    revision.current++;
    setPreview(null);
    setRemoved(true);
    setBusy(false);
    setError('');
    onChange?.(initialUrl ? null : undefined);
    input.current?.focus();
  };

  return (
    <fieldset className="wide cover-field">
      <legend>
        Фото зустрічі <span className="optional">необов’язково</span>
      </legend>
      <div className="cover-preview">
        {url ? (
          <img src={url} alt="Обране фото зустрічі" />
        ) : (
          <EventCover src={null} categoryId={categoryId} className="preview-art" />
        )}
      </div>
      <div className="cover-controls">
        <label className="upload-btn">
          {url ? 'Замінити фото' : '＋ Додати фото'}
          <input ref={input} type="file" className="visually-hidden" accept="image/jpeg,image/png,image/webp" onChange={(e) => void choose(e)} />
        </label>
        {(url || busy) && (
          <button type="button" className="remove-photo" onClick={remove}>
            {busy ? 'Скасувати' : 'Прибрати фото'}
          </button>
        )}
      </div>
      <p role="status">{busy && 'Обробляємо фото…'}</p>
      <p className="form-error" role="alert">
        {error}
      </p>
      <p className="demo-note">
        JPEG, PNG або WebP до 8 МБ. Без фото буде заставка за категорією. Фото зустрічі зможе побачити будь-хто:
        не додавайте приватних документів і знімків без згоди людей.
      </p>
    </fieldset>
  );
}
