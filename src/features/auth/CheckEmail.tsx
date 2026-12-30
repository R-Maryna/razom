import { useEffect, useState } from 'react';
import { messageFor } from './authApi';

export const RESEND_SECONDS = 60;

interface Props {
  email: string;
  message: string;
  resend: () => Promise<void>;
  onBack: () => void;
  /** Замість кнопки «Назад» — текстове посилання з цим написом. */
  backLink?: string;
}

export function CheckEmail({ email, message, resend, onBack, backLink }: Props) {
  const [wait, setWait] = useState(RESEND_SECONDS);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (wait === 0) return;
    const timer = window.setTimeout(() => setWait(wait - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);

  const again = async () => {
    setNotice('');
    setError('');
    try {
      await resend();
      setNotice('Запит прийнято. Перевірте пошту.');
      setWait(RESEND_SECONDS);
    } catch (e) {
      setError(messageFor(e));
    }
  };

  return (
    <div className="auth-form">
      <p>{message}</p>
      <p>
        Адреса: <strong>{email}</strong>. Не бачите листа? Перевірте теку «Спам».
      </p>
      <p className="form-error" role="alert">
        {error}
      </p>
      <button type="button" className="btn outline" disabled={wait > 0} onClick={() => void again()}>
        {wait > 0 ? `Надіслати ще раз через ${wait} с` : 'Надіслати лист ще раз'}
      </button>
      <button type="button" className={backLink ? 'text-link link-button' : 'btn secondary'} onClick={onBack}>
        {backLink ?? 'Назад'}
      </button>
      <p role="status">{notice}</p>
    </div>
  );
}
