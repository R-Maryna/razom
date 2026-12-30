'use client';

import { useEffect, useRef } from 'react';

/**
 * Token витрачається лише POST-запитом. auto — лист відкрито в браузері, де його запросили:
 * форма надсилається сама. Інакше (інший пристрій, поштовий сканер) потрібна кнопка.
 */
export function ConfirmForm({ token, type, auto }: { token: string; type: 'email' | 'recovery'; auto: boolean }) {
  const form = useRef<HTMLFormElement>(null);
  const sent = useRef(false);
  useEffect(() => {
    if (!auto || sent.current) return;
    sent.current = true;
    form.current?.requestSubmit();
  }, [auto]);

  return (
    <form ref={form} className="auth-form" method="post" action="/auth/confirm/verify">
      {auto && <p role="status">{type === 'recovery' ? 'Перевіряємо посилання…' : 'Підтверджуємо пошту…'}</p>}
      <input type="hidden" name="token_hash" value={token} />
      <input type="hidden" name="type" value={type} />
      <button type="submit" className="btn">
        {type === 'recovery' ? 'Продовжити' : 'Підтвердити'}
      </button>
    </form>
  );
}
