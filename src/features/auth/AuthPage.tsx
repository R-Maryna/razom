import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useLocation } from 'react-router';
import { z } from 'zod';
import { PageFrame } from '@/components/ui/PageFrame';
import { defaultCity } from '@/features/events/catalog';
import { env } from '@/lib/env';
import { writeReturnTo } from './oauthReturn';
import { messageFor, type Policy } from './authApi';
import { CityField, ConsentField, TextField } from './fields';
import { useFinishAuth, useReturnTo } from './navigation';
import { OtpStep } from './OtpStep';
import { consentSchema, nameSchema } from './schemas';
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

/** Дані реєстрації тримаємо лише в памʼяті до підтвердження пошти. */
export interface Draft {
  email: string;
  profile: { name: string; cityId: string; policy: Policy } | null;
}

export function AuthPage({ mode, dialog }: { mode: 'login' | 'register'; dialog: boolean }) {
  const returnTo = useReturnTo();
  const location = useLocation();
  const finish = useFinishAuth();
  const { status } = useAuth();
  const [draft, setDraft] = useState<Draft | null>(null);
  const title = mode === 'register' ? 'Реєстрація' : 'Вхід';

  // Уже увійшли (не під час введення коду — тоді перехід робить OtpStep).
  if (!draft && status === 'member') return <Navigate to={returnTo} replace state={location.state as unknown} />;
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

const email = z.string().trim().toLowerCase().pipe(z.email('Введіть адресу у форматі імʼя@пошта.ua'));
const loginSchema = z.object({ email, name: z.string(), city: z.string(), consent: z.boolean() });
const registerSchema = loginSchema.extend({ name: nameSchema, consent: consentSchema });

function EmailForm({ register: isRegister, onSent }: { register: boolean; onSent: (draft: Draft) => void }) {
  const { api } = useAuth();
  const [failure, setFailure] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(isRegister ? registerSchema : loginSchema),
    defaultValues: { email: '', name: '', city: defaultCity.id, consent: false },
  });

  const send = handleSubmit(async (values) => {
    setFailure('');
    try {
      // Фіксуємо версії умов, з якими людина погоджується зараз.
      const profile = isRegister ? { name: values.name, cityId: values.city, policy: await api.loadPolicy() } : null;
      await api.sendCode(values.email, isRegister);
      onSent({ email: values.email, profile });
    } catch (error) {
      setFailure(messageFor(error));
    }
  });

  return (
    <form className="auth-form" noValidate onSubmit={(e) => void send(e)}>
      {isRegister && (
        <>
          <TextField label="Ваше імʼя" {...register('name')} error={errors.name?.message} maxLength={40} autoComplete="given-name" placeholder="Наприклад, Олена" />
          <CityField {...register('city')} />
        </>
      )}
      <TextField label="Електронна пошта" {...register('email')} error={errors.email?.message} type="email" autoComplete="email" maxLength={100} />
      {isRegister && <ConsentField {...register('consent')} error={errors.consent?.message} />}
      <p className="demo-note">Пароль не потрібен: ми надішлемо одноразовий код на пошту.</p>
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
