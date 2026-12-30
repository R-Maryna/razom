'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { PageFrame } from '@/components/ui/PageFrame';
import { env } from '@/lib/env';
import { PageLink, useGo } from '@/lib/navigation';
import { AuthFailure, messageFor } from './authApi';
import { CheckEmail } from './CheckEmail';
import { takeEmail } from './emailPrefill';
import { ExistingAccountActions } from './ExistingAccountActions';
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
      : returnTo.startsWith('/oauth/')
        ? 'Щоб підключити застосунок, увійдіть або створіть профіль.'
        : '';

interface Props {
  mode: 'login' | 'register';
  dialog: boolean;
}

/** 'resend' — повторний лист зі сторінки входу; решта — відповіді на реєстрацію. */
interface Result {
  kind: 'sent' | 'exists' | 'resend';
  email: string;
}

export function AuthPage(props: Props) {
  // Перехід між входом і реєстрацією починає екран з нуля.
  return <AuthScreen key={props.mode} {...props} />;
}

function AuthScreen({ mode, dialog }: Props) {
  const returnTo = useReturnTo();
  const finish = useFinishAuth();
  const go = useGo();
  const { status, api } = useAuth();
  const [result, setResult] = useState<Result | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const isRegister = mode === 'register';
  const title = isRegister ? 'Реєстрація' : 'Вхід';
  const onboarding = `/onboarding?returnTo=${encodeURIComponent(returnTo)}`;

  // Уже увійшли. Під час входу з форми перехід робить вона сама.
  if (!signingIn && status === 'member') return <Redirect go={() => finish(returnTo)} />;
  if (!signingIn && status === 'incomplete') return <Redirect go={() => go(onboarding, { replace: true })} />;

  const query = `?returnTo=${encodeURIComponent(returnTo)}`;
  const another = () => setResult(null);

  if (result?.kind === 'exists') {
    return (
      <PageFrame title="Ви вже зареєстровані!" dialog={dialog} brand>
        <div className="auth-form">
          <p className="auth-intro">Обліковий запис із цією електронною поштою вже існує. Увійдіть, щоб продовжити.</p>
          <ExistingAccountActions email={result.email} query={query} />
          <button type="button" className="text-link link-button" onClick={another}>
            Зареєструватися з іншою поштою
          </button>
        </div>
      </PageFrame>
    );
  }
  if (result?.kind === 'sent') {
    return (
      <PageFrame title="Перевірте пошту" dialog={dialog} brand>
        <CheckEmail
          email={result.email}
          message="Ми надіслали лист для підтвердження реєстрації. Відкрийте його й натисніть «Підтвердити email»."
          resend={() => api.resendConfirmation(result.email)}
          onBack={another}
          backLink="Зареєструватися з іншою поштою"
        />
        <section className="auth-known" aria-labelledby="auth-known-title">
          <h2 id="auth-known-title">Листа немає?</h2>
          <div className="auth-form">
            <p>Можливо, ви вже реєструвалися з цією поштою. Тоді новий лист не надходить: увійдіть або відновіть пароль.</p>
            <ExistingAccountActions email={result.email} query={query} />
          </div>
        </section>
      </PageFrame>
    );
  }
  if (result) {
    return (
      <PageFrame title="Підтвердьте пошту" dialog={dialog} brand>
        <CheckEmail
          email={result.email}
          message="Вашу пошту ще не підтверджено. Ми надіслали новий лист: відкрийте його й натисніть «Підтвердити email»."
          resend={() => api.resendConfirmation(result.email)}
          onBack={another}
        />
      </PageFrame>
    );
  }
  return (
    <PageFrame title={title} dialog={dialog} brand>
      <p className="auth-intro">{reason(returnTo) || (isRegister ? 'Життя цікавіше разом.' : 'Раді вас бачити!')}</p>
      <CredentialsForm
        register={isRegister}
        returnTo={returnTo}
        onResult={setResult}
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
  onResult: (result: Result) => void;
  onSigningIn: (busy: boolean) => void;
  onSignedIn: (complete: boolean) => void;
}

function CredentialsForm({ register: isRegister, returnTo, onResult, onSigningIn, onSignedIn }: FormProps) {
  const { api } = useAuth();
  const [failure, setFailure] = useState<unknown>(null);
  const {
    register,
    handleSubmit,
    getValues,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(isRegister ? registerSchema : loginSchema),
    defaultValues: { email: '', password: '' },
  });

  useEffect(() => {
    const email = takeEmail();
    if (email) setValue('email', email);
  }, [setValue]);

  const submit = handleSubmit(async ({ email, password }) => {
    setFailure(null);
    try {
      if (isRegister) {
        // Посилання з листа відкриє нову вкладку: куди повернутися, памʼятає cookie.
        writeReturnTo(returnTo, 3600);
        onResult({ kind: await api.signUp(email), email });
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
          {/* new-password, щоб браузер не підставляв збережений пароль у вікно входу (рішення власниці). */}
          <PasswordField label="Пароль" {...register('password')} error={errors.password?.message} autoComplete="new-password" />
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
        <button
          type="button"
          className="btn outline"
          onClick={() => {
            const email = getValues('email').trim().toLowerCase();
            void api.resendConfirmation(email).then(() => onResult({ kind: 'resend', email }), setFailure);
          }}
        >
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
