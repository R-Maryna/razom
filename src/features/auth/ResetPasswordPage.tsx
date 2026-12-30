'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { PageFrame } from '@/components/ui/PageFrame';
import { useToast } from '@/components/ui/toast';
import { PageLink, useGo } from '@/lib/navigation';
import { messageFor } from './authApi';
import { PasswordField } from './fields';
import { clearPasswordPending } from './passwordPending';
import { clearRecovery } from './recovery';
import { newPasswordSchema } from './schemas';
import { useAuth } from './session';

const schema = z
  .object({ password: newPasswordSchema, repeat: z.string() })
  .refine((v) => v.password === v.repeat, { path: ['repeat'], message: 'Паролі не збігаються' });

export function ResetPasswordPage({ recoveryFor }: { recoveryFor: string | null }) {
  const { api, user, status } = useAuth();
  const go = useGo();
  const toast = useToast();
  const [failure, setFailure] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { password: '', repeat: '' } });

  const save = handleSubmit(async ({ password }) => {
    setFailure('');
    try {
      await api.updatePassword(password);
      clearRecovery();
      clearPasswordPending();
      toast('Пароль змінено');
      go(status === 'incomplete' ? '/onboarding' : '/', { replace: true });
    } catch (error) {
      setFailure(messageFor(error));
    }
  });

  return (
    <PageFrame title="Новий пароль" dialog={false} brand>
      {status === 'loading' ? (
        <p role="status">Перевіряємо посилання…</p>
      ) : !user || user.id !== recoveryFor ? (
        <div role="alert">
          <p>Посилання вже не дійсне. Запросіть новий лист для відновлення.</p>
          <PageLink className="btn" href="/forgot-password">
            Відновити пароль
          </PageLink>
        </div>
      ) : (
        <form className="auth-form" noValidate onSubmit={(e) => void save(e)}>
          <p className="auth-intro">Створіть новий пароль для свого акаунта.</p>
          <PasswordField label="Новий пароль" {...register('password')} error={errors.password?.message} hint="Щонайменше 8 символів" autoComplete="new-password" />
          <PasswordField label="Повторіть пароль" {...register('repeat')} error={errors.repeat?.message} autoComplete="new-password" />
          <button type="submit" className="btn" disabled={isSubmitting}>
            {isSubmitting ? 'Зберігаємо…' : 'Зберегти пароль'}
          </button>
          <p className="form-error" role="alert">
            {failure}
          </p>
        </form>
      )}
    </PageFrame>
  );
}
