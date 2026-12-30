'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { PageFrame } from '@/components/ui/PageFrame';
import { env } from '@/lib/env';
import { PageLink, useGo } from '@/lib/navigation';
import { AuthFailure, messageFor } from './authApi';
import { CheckEmail } from './CheckEmail';
import { PasswordField, TextField } from './fields';
import { Redirect, useFinishAuth, useReturnTo } from './navigation';
import { writeReturnTo } from './oauthReturn';
import { emailSchema } from './schemas';
import { useAuth } from './session';

const reason = (returnTo: string) =>
  returnTo === '/events/new'
    ? 'Щоб створити зустріч, потрібно зареєструватися.'
    : returnTo.startsWith('/events/')
      ? 'Щоб приєднатися до зустрічі, увійдіть або створіть профіль.'
      : '';

export function AuthPage({ mode, dialog }: { mode: 'login' | 'register'; dialog: boolean }) {
  const returnTo = useReturnTo();
  const finish = useFinishAuth();
  const go = useGo();
  const { status, api } = useAuth();
  const [sentTo, setSentTo] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const isRegister = mode === 'register';
  const title = isRegister ? 'Реєстрація' : 'Вхід';
  const onboarding = `/onboarding?returnTo=${encodeURIComponent(returnTo)}`;

  // Уже увійшли. Під час входу з форми перехід робить вона сама.
  if (!signingIn && status === 'member') return <Redirect go={() => finish(returnTo)} />;
  if (!signingIn && status === 'incomplete') return <Redirect go={() => go(onboarding, { replace: true })} />;

  if (sentTo) {
    return (
      <PageFrame title="Перевірте пошту" dialog={dialog} brand>
        <CheckEmail
          email={sentTo}
          message="Відкрийте лист і натисніть «Підтвердити email», щоб завершити реєстрацію. Якщо акаунт із цією поштою вже є, увійдіть або відновіть пароль."
          resend={() => api.resendConfirmation(sentTo)}
          onBack={() => setSentTo('')}
        />
      </PageFrame>
    );
  }

  const query = `?returnTo=${encodeURIComponent(returnTo)}`;
  return (
    <PageFrame title={title} dialog={dialog} brand>
      <p className="auth-intro">{reason(returnTo) || (isRegister ? 'Життя цікавіше разом.' : 'Раді вас бачити!')}</p>
      <CredentialsForm
        key={mode}
        register={isRegister}
        returnTo={returnTo}
        onSent={setSentTo}
        onSigningIn={setSigningIn}
        onSignedIn={(complete) => finish(complete ? returnTo : onboarding)}
      />
      {env.googleAuthEnabled && <GoogleButton returnTo={returnTo} />}
      <p className="auth-foot">
        {isRegister ? 'Вже маєте акаунт?' : 'Вперше тут?'}{' '}
        <PageLink className="text-link" href={`/${isRegister ? 'login' : 'register'}${query}`} replace>
          {isRegister ? 'Увійти' : 'Зареєструватися'}
        </PageLink>
      </p>
    </PageFrame>
  );
}

// Для входу довжину пароля не перевіряємо: чинність вирішує сервер. При реєстрації пароля ще немає.
const loginSchema = z.object({ email: emailSchema, password: z.string().min(1, 'Введіть пароль') });
const registerSchema = z.object({ email: emailSchema, password: z.string() });

interface FormProps {
  register: boolean;
  returnTo: string;
  onSent: (email: string) => void;
  onSigningIn: (busy: boolean) => void;
  onSignedIn: (complete: boolean) => void;
}

function CredentialsForm({ register: isRegister, returnTo, onSent, onSigningIn, onSignedIn }: FormProps) {
  const { api } = useAuth();
  const [failure, setFailure] = useState<unknown>(null);
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(isRegister ? registerSchema : loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const submit = handleSubmit(async ({ email, password }) => {
    setFailure(null);
    try {
      if (isRegister) {
        // Посилання з листа відкриє нову вкладку: куди повернутися, памʼятає cookie.
        writeReturnTo(returnTo, 3600);
        await api.signUp(email);
        onSent(email);
      } else {
        onSigningIn(true);
        const user = await api.signIn(email, password);
        const account = await api.loadAccount(user.id);
        onSignedIn(account.complete);
      }
    } catch (error) {
      onSigningIn(false);
      setFailure(error);
    }
  });

  return (
    <form className="auth-form" noValidate onSubmit={(e) => void submit(e)}>
      <TextField label="Електронна пошта" {...register('email')} error={errors.email?.message} type="email" autoComplete="email" maxLength={100} />
      {isRegister ? (
        <p className="demo-note">Ми надішлемо лист для підтвердження. Пароль і решту даних ви задасте після цього.</p>
      ) : (
        <>
          <PasswordField label="Пароль" {...register('password')} error={errors.password?.message} autoComplete="current-password" />
          <PageLink className="text-link forgot" href="/forgot-password" replace>
            Забули пароль?
          </PageLink>
        </>
      )}
      <button type="submit" className="btn" disabled={isSubmitting}>
        {isRegister ? (isSubmitting ? 'Реєструємо…' : 'Зареєструватися') : isSubmitting ? 'Входимо…' : 'Увійти'}
      </button>
      <p className="form-error" role="alert">
        {failure ? messageFor(failure) : ''}
      </p>
      {failure instanceof AuthFailure && failure.kind === 'unconfirmed' && (
        <button type="button" className="btn outline" onClick={() => void api.resendConfirmation(getValues('email').trim().toLowerCase()).then(() => onSent(getValues('email')), setFailure)}>
          Надіслати лист ще раз
        </button>
      )}
    </form>
  );
}

function GoogleButton({ returnTo }: { returnTo: string }) {
  const { api } = useAuth();
  const [failure, setFailure] = useState('');
  const start = async () => {
    writeReturnTo(returnTo);
    try {
      await api.signInWithGoogle(`${env.appUrl ?? window.location.origin}/auth/callback`);
    } catch (error) {
      setFailure(messageFor(error));
    }
  };
  return (
    <div className="stack">
      <p className="or">або</p>
      <button type="button" className="btn secondary" onClick={() => void start()}>
        Продовжити з Google
      </button>
      <p className="form-error" role="alert">
        {failure}
      </p>
    </div>
  );
}
