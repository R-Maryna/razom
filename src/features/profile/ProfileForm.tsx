import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { messageFor, type Account } from '@/features/auth/authApi';
import { CityField, ConsentField, TextField } from '@/features/auth/fields';
import { consentSchema, nameSchema } from '@/features/auth/schemas';
import { useAuth } from '@/features/auth/session';
import { activeCities, defaultCity } from '@/features/events/catalog';

const base = z.object({ name: nameSchema, city: z.string(), consent: z.boolean() });

/** needsConsent — новий профіль або оновлені умови. Прапорець ніколи не відмічений наперед. */
export function ProfileForm({ account, needsConsent, submitLabel, onSaved }: {
  account: Account;
  needsConsent: boolean;
  submitLabel: string;
  onSaved: () => void;
}) {
  const { saveProfile } = useAuth();
  const [failure, setFailure] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof base>>({
    resolver: zodResolver(needsConsent ? base.extend({ consent: consentSchema }) : base),
    defaultValues: {
      name: account.name ?? '',
      city: activeCities.find((c) => c.id === account.cityId)?.id ?? defaultCity.id,
      consent: false,
    },
  });

  const save = handleSubmit(async ({ name, city }) => {
    setFailure('');
    try {
      await saveProfile({ name, cityId: city, policy: account.policy });
      onSaved();
    } catch (error) {
      setFailure(messageFor(error));
    }
  });

  return (
    <form className="auth-form" noValidate onSubmit={(e) => void save(e)}>
      <TextField label="Ваше імʼя" {...register('name')} error={errors.name?.message} maxLength={40} autoComplete="given-name" />
      <CityField {...register('city')} />
      {needsConsent && <ConsentField {...register('consent')} error={errors.consent?.message} />}
      <button type="submit" className="btn" disabled={isSubmitting}>
        {isSubmitting ? 'Зберігаємо…' : submitLabel}
      </button>
      <p className="form-error" role="alert">
        {failure}
      </p>
    </form>
  );
}
