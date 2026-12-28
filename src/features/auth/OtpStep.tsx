import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { messageFor } from './authApi';
import type { Draft } from './AuthPage';
import { useAuth } from './session';

export const RESEND_SECONDS = 60;

export function OtpStep({ draft, onBack, onDone }: { draft: Draft; onBack: () => void; onDone: (complete: boolean) => void }) {
  const { api, saveProfile } = useAuth();
  const queryClient = useQueryClient();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(RESEND_SECONDS);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => input.current?.focus(), []);
  useEffect(() => {
    if (wait === 0) return;
    const timer = window.setTimeout(() => setWait(wait - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (code.length !== 6) {
      setError('Введіть 6 цифр із листа.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const user = await api.verifyCode(draft.email, code);
      let account = await api.loadAccount(user.id);
      // Наявний профіль не перезаписуємо даними з форми реєстрації.
      if (!account.complete && !account.name && draft.profile) {
        // Якщо зберегти не вдалося (наприклад, умови оновились), людина доповнить профіль далі.
        await saveProfile(draft.profile).catch(() => {});
        account = await api.loadAccount(user.id);
      }
      queryClient.setQueryData(['account', user.id], account);
      onDone(account.complete);
    } catch (e) {
      setError(messageFor(e));
      setBusy(false);
      input.current?.focus();
    }
  };

  const resend = async () => {
    setError('');
    setNotice('');
    try {
      await api.sendCode(draft.email, Boolean(draft.profile));
      setCode('');
      setNotice('Надіслали новий код.');
      setWait(RESEND_SECONDS);
      input.current?.focus();
    } catch (e) {
      setError(messageFor(e));
    }
  };

  return (
    <form className="auth-form" noValidate onSubmit={(e) => void submit(e)}>
      <p>
        {draft.profile ? 'Ми надіслали код на ' : 'Якщо адреса зареєстрована, ми надіслали код на '}
        <strong>{draft.email}</strong>. Перевірте також теку «Спам».
      </p>
      <label>
        Код із листа (6 цифр)
        <input
          ref={input}
          className="otp"
          inputMode="numeric"
          autoComplete="one-time-code"
          value={code}
          aria-invalid={Boolean(error)}
          aria-describedby="otp-error"
          // Без maxLength: вставлений код із пробілами чи дефісом очищуємо самі.
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
        />
      </label>
      <p className="form-error" id="otp-error" role="alert">
        {error}
      </p>
      <button type="submit" className="btn" disabled={busy}>
        {busy ? 'Перевіряємо…' : 'Підтвердити'}
      </button>
      <button type="button" className="btn outline" disabled={wait > 0 || busy} onClick={() => void resend()}>
        {wait > 0 ? `Надіслати ще раз через ${wait} с` : 'Надіслати ще раз'}
      </button>
      <button type="button" className="btn secondary" disabled={busy} onClick={onBack}>
        Змінити пошту
      </button>
      <p role="status">{notice}</p>
    </form>
  );
}
