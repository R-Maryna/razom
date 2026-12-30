'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { PageFrame } from '@/components/ui/PageFrame';
import { PageLink } from '@/lib/navigation';
import { messageFor } from './authApi';
import { CheckEmail } from './CheckEmail';
import { keepEmail, takeEmail } from './emailPrefill';
import { TextField } from './fields';
import { useReturnTo } from './navigation';
import { emailSchema } from './schemas';
import { markResetRequested } from './recovery';
import { useAuth } from './session';

const schema = z.object({ email: emailSchema });

export function ForgotPasswordPage({ dialog }: { dialog: boolean }) {
  const { api } = useAuth();
  const returnTo = useReturnTo();
  const [sentTo, setSentTo] = useState('');
  const [failure, setFailure] = useState('');
  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { email: '' } });

  useEffect(() => {
    const email = takeEmail();
    if (email) setValue('email', email);
  }, [setValue]);

  const send = handleSubmit(async ({ email }) => {
    setFailure('');
    try {
      markResetRequested();
      await api.requestPasswordReset(email);
      setSentTo(email);
    } catch (error) {
      setFailure(messageFor(error));
    }
  });

  return (
    <PageFrame title={sentTo ? 'Перевірте пошту' : 'Відновлення пароля'} dialog={dialog} brand>
      {sentTo ? (
        <CheckEmail
          email={sentTo}
          message="Якщо для цієї адреси доступне відновлення, ви отримаєте лист із посиланням."
          resend={() => api.requestPasswordReset(sentTo)}
          onBack={() => setSentTo('')}
        />
      ) : (
        <form className="auth-form" noValidate onSubmit={(e) => void send(e)}>
          <p className="auth-intro">Введіть електронну пошту, яку використовуєте для входу.</p>
          <TextField label="Електронна пошта" {...register('email')} error={errors.email?.message} type="email" autoComplete="email" maxLength={100} />
          <button type="submit" className="btn" disabled={isSubmitting}>
            {isSubmitting ? 'Надсилаємо…' : 'Надіслати посилання'}
          </button>
          <p className="form-error" role="alert">
            {failure}
          </p>
        </form>
      )}
      <p className="auth-foot">
        <PageLink
          className="text-link"
          href={`/login?returnTo=${encodeURIComponent(returnTo)}`}
          replace
          onClick={() => keepEmail(getValues('email').trim())}
        >
          Назад до входу
        </PageLink>
      </p>
    </PageFrame>
  );
}
