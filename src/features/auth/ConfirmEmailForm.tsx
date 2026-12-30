'use client';

import { useState, type FormEvent } from 'react';
import { PasswordField } from './fields';
import { passwordFits } from './schemas';

const INVALID = 'Пароль: щонайменше 8 символів і не довший за 72 байти.';

/** Звичайна форма (POST): пароль задає той, хто має доступ до пошти. */
export function ConfirmEmailForm({ token, rejected }: { token: string; rejected: boolean }) {
  const [error, setError] = useState(rejected ? INVALID : '');
  const check = (event: FormEvent<HTMLFormElement>) => {
    const value = new FormData(event.currentTarget).get('password');
    if (typeof value === 'string' && passwordFits(value)) return;
    event.preventDefault();
    setError(INVALID);
  };
  return (
    <form className="auth-form" method="post" action="/auth/confirm/verify" noValidate onSubmit={check}>
      <input type="hidden" name="token_hash" value={token} />
      <input type="hidden" name="type" value="email" />
      <PasswordField
        label="Пароль"
        name="password"
        autoComplete="current-password"
        hint="Введіть пароль, вказаний під час реєстрації. Чинним буде саме той, що ви введете тут."
        error={error || undefined}
      />
      <button type="submit" className="btn">
        Підтвердити
      </button>
    </form>
  );
}
