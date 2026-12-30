import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useToast } from '@/components/ui/toast';
import { messageFor } from '@/features/auth/authApi';
import { useAuth } from '@/features/auth/session';
import { usePage } from '@/lib/navigation';

/** Незворотна дія: пояснення → новий код на пошту → видалення. Права й умови перевіряє сервер. */
export function DeleteAccount() {
  const { api, user, signOut } = useAuth();
  const { leave } = usePage();
  const router = useRouter();
  const toast = useToast();
  const [step, setStep] = useState<'closed' | 'explain' | 'code'>('closed');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (!user) return null;

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (e) {
      setError(messageFor(e));
    }
    setBusy(false);
  };

  const send = () =>
    run(async () => {
      await api.sendCode(user.email, false);
      setStep('code');
    });

  const remove = (event: FormEvent) => {
    event.preventDefault();
    if (code.length !== 6) {
      setError('Введіть 6 цифр із листа.');
      return;
    }
    void run(async () => {
      await api.verifyCode(user.email, code);
      await api.deleteAccount();
      await leave('/');
      await signOut();
      // Дані, відрендерені сервером для попередньої сесії, запитуємо наново.
      router.refresh();
      toast('Акаунт видалено');
    });
  };

  if (step === 'closed') {
    return (
      <button type="button" className="btn secondary" onClick={() => setStep('explain')}>
        Видалити акаунт
      </button>
    );
  }
  return (
    <form className="auth-form confirm" aria-label="Видалення акаунта" noValidate onSubmit={remove}>
      <p>
        <strong>Видалення не можна скасувати.</strong> Зникнуть профіль, згоди, участь у зустрічах, збережене, ваші зустрічі та фото.
        Скарги зберігаються ще 6 місяців без вашого імені.
      </p>
      <p>Якщо на вашу майбутню зустріч уже записалися люди, спершу скасуйте її.</p>
      {step === 'code' && (
        <label>
          Код із листа для видалення (6 цифр)
          <input
            // eslint-disable-next-line jsx-a11y/no-autofocus -- поле зʼявляється після дії людини
            autoFocus
            className="otp"
            inputMode="numeric"
            autoComplete="one-time-code"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          />
        </label>
      )}
      <p className="form-error" role="alert">
        {error}
      </p>
      {step === 'explain' ? (
        <button type="button" className="btn" disabled={busy} onClick={() => void send()}>
          Надіслати код на пошту
        </button>
      ) : (
        <button type="submit" className="btn" disabled={busy}>
          {busy ? 'Видаляємо…' : 'Видалити назавжди'}
        </button>
      )}
      <button
        type="button"
        className="btn secondary"
        disabled={busy}
        onClick={() => {
          setStep('closed');
          setCode('');
          setError('');
        }}
      >
        Ні, залишити
      </button>
    </form>
  );
}
