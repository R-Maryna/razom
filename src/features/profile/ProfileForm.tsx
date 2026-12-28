import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { messageFor, type Account } from '@/features/auth/authApi';
import { ConsentField, TextField } from '@/features/auth/fields';
import { consentSchema, nameSchema } from '@/features/auth/schemas';
import { useAuth } from '@/features/auth/session';
import { SettlementAutocomplete } from '@/features/settlements/SettlementAutocomplete';

const base = z.object({ name: nameSchema, consent: z.boolean() });

/** needsConsent — новий профіль або оновлені умови. Прапорець ніколи не відмічений наперед. */
export function ProfileForm({ account, needsConsent, submitLabel, onSaved }: {
  account: Account;
  needsConsent: boolean;
  submitLabel: string;
  onSaved: () => void;
}) {
  const { saveProfile } = useAuth();
  const [failure, setFailure] = useState('');
  const [settlement, setSettlement] = useState(account.settlement);
  const [choosing, setChoosing] = useState(false);
  const [placeError, setPlaceError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof base>>({
    resolver: zodResolver(needsConsent ? base.extend({ consent: consentSchema }) : base),
    defaultValues: {
      name: account.name ?? '',
      consent: false,
    },
  });

  const problem = () =>
    choosing
      ? 'Підтвердіть або скасуйте вибір населеного пункту.'
      : !settlement?.is_active
        ? 'Оберіть населений пункт і натисніть «Підтвердити».'
        : '';

  const save = handleSubmit(
    async ({ name }) => {
      setFailure('');
      setPlaceError(problem());
      if (problem()) return;
      try {
        await saveProfile({ name, settlementId: settlement!.id, policy: account.policy });
        onSaved();
      } catch (error) {
        setFailure(messageFor(error));
      }
    },
    // Помилки всіх полів показуємо разом.
    () => setPlaceError(problem()),
  );

  return (
    <form className="auth-form" noValidate onSubmit={(e) => void save(e)}>
      <TextField label="Ваше імʼя" {...register('name')} error={errors.name?.message} maxLength={40} autoComplete="given-name" />
      <SettlementAutocomplete
        variant="inline"
        context="profile"
        value={settlement}
        onChange={(next) => {
          setSettlement(next);
          setPlaceError('');
        }}
        onPendingChange={setChoosing}
        error={placeError}
      />
      <p className="demo-note">Місто або село у профілі не розкриває вашу точну адресу.</p>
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
