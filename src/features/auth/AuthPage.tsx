import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useSearchParams } from 'react-router';
import { z } from 'zod';
import { PageFrame } from '@/components/ui/PageFrame';
import { activeCities, defaultCity } from '@/features/events/catalog';
import { safeReturnTo } from '@/lib/returnTo';

const reasons = (returnTo: string) =>
  returnTo === '/events/new'
    ? 'Щоб створити зустріч, потрібно зареєструватися.'
    : returnTo.startsWith('/events/')
      ? 'Щоб приєднатися до зустрічі, увійдіть або створіть профіль.'
      : 'Знайомтеся, організовуйте зустрічі та долучайтеся до них.';

export function AuthPage({ mode, dialog }: { mode: 'login' | 'register'; dialog: boolean }) {
  const [params] = useSearchParams();
  const location = useLocation();
  const returnTo = safeReturnTo(params.get('returnTo'));
  const tabs = [
    { id: 'register', name: 'Реєстрація' },
    { id: 'login', name: 'Вхід' },
  ] as const;

  return (
    <PageFrame title={mode === 'register' ? 'Реєстрація' : 'Вхід'} dialog={dialog}>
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
      <AuthForm key={mode} register={mode === 'register'} />
    </PageFrame>
  );
}

const email = z.string().trim().pipe(z.email('Введіть адресу у форматі імʼя@пошта.ua'));
const loginSchema = z.object({ email, name: z.string(), city: z.string(), consent: z.boolean() });
const registerSchema = loginSchema.extend({
  name: z.string().trim().min(2, 'Імʼя: від 2 до 40 знаків').max(40, 'Імʼя: від 2 до 40 знаків'),
  consent: z.boolean().refine((v) => v, 'Потрібна ваша згода'),
});

function AuthForm({ register: isRegister }: { register: boolean }) {
  const [sent, setSent] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(isRegister ? registerSchema : loginSchema),
    defaultValues: { email: '', name: '', city: defaultCity.id, consent: false },
  });
  const invalid = (name: 'email' | 'name' | 'consent') => ({
    'aria-invalid': Boolean(errors[name]),
    'aria-describedby': errors[name] ? `auth-${name}-error` : undefined,
  });
  const message = (name: 'email' | 'name' | 'consent') =>
    errors[name] && (
      <p className="form-error" id={`auth-${name}-error`}>
        {errors[name].message}
      </p>
    );

  return (
    <form className="auth-form" noValidate onSubmit={(e) => void handleSubmit(() => setSent(true))(e)}>
      {isRegister && (
        <>
          <label>
            Ваше імʼя
            <input {...register('name')} {...invalid('name')} maxLength={40} autoComplete="given-name" placeholder="Наприклад, Олена" />
          </label>
          {message('name')}
          <label>
            Місто
            <select {...register('city')}>
              {activeCities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      <label>
        Електронна пошта
        <input {...register('email')} {...invalid('email')} type="email" autoComplete="email" maxLength={100} />
      </label>
      {message('email')}
      {isRegister && (
        <>
          <label className="check">
            <input type="checkbox" {...register('consent')} {...invalid('consent')} />
            <span>Приймаю умови користування та політику приватності</span>
          </label>
          {message('consent')}
          <p className="legal-links">
            <Link className="text-link" to="/terms">
              Умови
            </Link>
            <Link className="text-link" to="/privacy">
              Приватність
            </Link>
          </p>
        </>
      )}
      <p className="demo-note">Пароль не потрібен: ми надсилатимемо одноразовий код на пошту.</p>
      <button type="submit" className="btn">
        Отримати код
      </button>
      <p className="notice-status" role="status">
        {sent && 'Вхід ще не підключено: лист не надіслано, профіль не створено.'}
      </p>
    </form>
  );
}
