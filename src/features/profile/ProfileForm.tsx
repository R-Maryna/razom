import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { AuthFailure, messageFor, type Account } from '@/features/auth/authApi';
import { ConsentField, PasswordField, TextField } from '@/features/auth/fields';
import { clearPasswordPending, usePasswordPending } from '@/features/auth/passwordPending';
import { consentSchema, nameSchema, newPasswordSchema } from '@/features/auth/schemas';
import { useAuth } from '@/features/auth/session';
import { SettlementAutocomplete } from '@/features/settlements/SettlementAutocomplete';

const base = z.object({ name: nameSchema, password: z.string(), consent: z.boolean() });

/** needsConsent — новий профіль або оновлені умови. Прапорець ніколи не відмічений наперед. */
export function ProfileForm({ account, needsConsent, submitLabel, onSaved }: {
  account: Account;
  needsConsent: boolean;
  submitLabel: string;
  onSaved: () => void;
}) {
  const { saveProfile, api, user } = useAuth();
  const askPassword = usePasswordPending(user?.id);
  const [failure, setFailure] = useState('');
  const [settlement, setSettlement] = useState(account.settlement);
  const [choosing, setChoosing] = useState(false);
  const [placeError, setPlaceError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof base>>({
    resolver: zodResolver(
      base.extend({
        consent: needsConsent ? consentSchema : z.boolean(),
        password: askPassword ? newPasswordSchema : z.string(),
      }),
    ),
    defaultValues: {
      name: account.name ?? '',
      password: '',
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
    async ({ name, password }) => {
      setFailure('');
      setPlaceError(problem());
      if (problem()) return;
      try {
        if (askPassword) {
          // «Той самий пароль» означає, що його вже збережено під час попередньої спроби.
          await api.updatePassword(password).catch((error: unknown) => {
            if (!(error instanceof AuthFailure && error.kind === 'same')) throw error;
          });
          clearPasswordPending();
        }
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
      {askPassword && (
        <PasswordField
          label="Пароль"
          {...register('password')}
          error={errors.password?.message}
          hint="Щонайменше 8 символів. З ним і поштою ви входитимете наступного разу."
          autoComplete="new-password"
        />
      )}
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
