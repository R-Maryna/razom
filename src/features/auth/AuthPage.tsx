import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useLocation } from 'react-router';
import { z } from 'zod';
import { PageFrame } from '@/components/ui/PageFrame';
import { env } from '@/lib/env';
import { writeReturnTo } from './oauthReturn';
import { messageFor } from './authApi';
import { TextField } from './fields';
import { useFinishAuth, useReturnTarget, useReturnTo } from './navigation';
import { OtpStep } from './OtpStep';
import { useAuth } from './session';

const reasons = (returnTo: string) =>
  returnTo === '/events/new'
    ? 'Щоб створити зустріч, потрібно зареєструватися.'
    : returnTo.startsWith('/events/')
      ? 'Щоб приєднатися до зустрічі, увійдіть або створіть профіль.'
      : 'Знайомтеся, організовуйте зустрічі та долучайтеся до них.';

const tabs = [
  { id: 'register', name: 'Реєстрація' },
  { id: 'login', name: 'Вхід' },
] as const;

/** Імʼя, населений пункт і згоду питаємо вже після підтвердження пошти (онбординг). */
export interface Draft {
  email: string;
  register: boolean;
}

export function AuthPage({ mode, dialog }: { mode: 'login' | 'register'; dialog: boolean }) {
  const returnTo = useReturnTo();
  const location = useLocation();
  const finish = useFinishAuth();
  const target = useReturnTarget();
  const { status } = useAuth();
  const [draft, setDraft] = useState<Draft | null>(null);
  const title = mode === 'register' ? 'Реєстрація' : 'Вхід';

  // Уже увійшли (не під час введення коду — тоді перехід робить OtpStep).
  if (!draft && status === 'member') return <Navigate replace {...target(returnTo)} />;
  if (!draft && status === 'incomplete') {
    return <Navigate to={`/onboarding?returnTo=${encodeURIComponent(returnTo)}`} replace state={location.state as unknown} />;
  }

  return (
    <PageFrame title={title} dialog={dialog}>
      {draft ? (
        <OtpStep draft={draft} onBack={() => setDraft(null)} onDone={(complete) => finish(complete ? returnTo : `/onboarding?returnTo=${encodeURIComponent(returnTo)}`)} />
      ) : (
        <>
          <p>{reasons(returnTo)}</p>
          <nav className="auth-tabs" aria-label="Вхід або реєстрація">
            {tabs.map((tab) => (
              <Link
                key={tab.id}
                to={`/${tab.id}?returnTo=${encodeURIComponent(returnTo)}`}
                state={location.state as unknown}
                replace
                preventScrollReset
                aria-current={mode === tab.id ? 'page' : undefined}
              >
                {tab.name}
              </Link>
            ))}
          </nav>
          <EmailForm key={mode} register={mode === 'register'} onSent={setDraft} />
          {env.googleAuthEnabled && <GoogleButton returnTo={returnTo} />}
        </>
      )}
    </PageFrame>
  );
}

const emailSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Введіть адресу у форматі імʼя@пошта.ua')),
});

function EmailForm({ register: isRegister, onSent }: { register: boolean; onSent: (draft: Draft) => void }) {
  const { api } = useAuth();
  const [failure, setFailure] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof emailSchema>>({ resolver: zodResolver(emailSchema), defaultValues: { email: '' } });

  const send = handleSubmit(async ({ email }) => {
    setFailure('');
    try {
      await api.sendCode(email, isRegister);
      onSent({ email, register: isRegister });
    } catch (error) {
      setFailure(messageFor(error));
    }
  });

  return (
    <form className="auth-form" noValidate onSubmit={(e) => void send(e)}>
      <TextField label="Електронна пошта" {...register('email')} error={errors.email?.message} type="email" autoComplete="email" maxLength={100} />
      <p className="demo-note">
        Пароль не потрібен: ми надішлемо одноразовий код на пошту.
        {isRegister && ' Імʼя та населений пункт запитаємо після цього.'}
      </p>
      <button type="submit" className="btn" disabled={isSubmitting}>
        {isSubmitting ? 'Надсилаємо…' : 'Отримати код'}
      </button>
      <p className="form-error" role="alert">
        {failure}
      </p>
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
      <button type="button" className="btn secondary" onClick={() => void start()}>
        Продовжити з Google
      </button>
      <p className="form-error" role="alert">
        {failure}
      </p>
    </div>
  );
}
