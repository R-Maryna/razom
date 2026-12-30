import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useToast } from '@/components/ui/toast';
import { AuthFailure, messageFor } from '@/features/auth/authApi';
import { PasswordField } from '@/features/auth/fields';
import { writeReturnTo } from '@/features/auth/oauthReturn';
import { useAuth } from '@/features/auth/session';
import { env } from '@/lib/env';
import { usePage } from '@/lib/navigation';

/** Незворотна дія: пояснення → повторне підтвердження особи → видалення. Права й умови перевіряє сервер. */
export function DeleteAccount() {
  const { api, user, signOut } = useAuth();
  const { leave } = usePage();
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [failure, setFailure] = useState<unknown>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (!user) return null;

  const remove = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setFailure(null);
    if (user.hasPassword && !password) {
      setError('Введіть пароль.');
      return;
    }
    setBusy(true);
    try {
      // Сервер приймає видалення лише зі свіжим входом.
      if (user.hasPassword) await api.signIn(user.email, password);
      await api.deleteAccount();
      await leave('/');
      await signOut();
      // Дані, відрендерені сервером для попередньої сесії, запитуємо наново.
      router.refresh();
      toast('Акаунт видалено');
    } catch (e) {
      setFailure(e);
      setError(e instanceof AuthFailure && e.kind === 'credentials' ? 'Пароль неправильний.' : messageFor(e));
    }
    setBusy(false);
  };

  const google = async () => {
    writeReturnTo('/profile');
    await api.signInWithGoogle(`${env.appUrl ?? window.location.origin}/auth/callback`).catch((e: unknown) => setError(messageFor(e)));
  };

  if (!open) {
    return (
      <button type="button" className="btn secondary" onClick={() => setOpen(true)}>
        Видалити акаунт
      </button>
    );
  }
  return (
    <form className="auth-form confirm" aria-label="Видалення акаунта" noValidate onSubmit={(e) => void remove(e)}>
      <p>
        <strong>Видалення не можна скасувати.</strong> Зникнуть профіль, згоди, участь у зустрічах, збережене, ваші зустрічі та фото.
        Скарги зберігаються ще 6 місяців без вашого імені.
      </p>
      <p>Якщо на вашу майбутню зустріч уже записалися люди, спершу скасуйте її.</p>
      {user.hasPassword && (
        <>
          <PasswordField label="Ваш пароль" name="delete-password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <p>Увійшли раніше без пароля? Задайте його через «Забули пароль?» на сторінці входу.</p>
        </>
      )}
      <p className="form-error" role="alert">
        {error}
      </p>
      {!user.hasPassword && failure instanceof AuthFailure && failure.kind === 'reauth' && (
        <button type="button" className="btn outline" onClick={() => void google()}>
          Увійти через Google ще раз
        </button>
      )}
      <button type="submit" className="btn" disabled={busy}>
        {busy ? 'Видаляємо…' : 'Видалити назавжди'}
      </button>
      <button
        type="button"
        className="btn secondary"
        disabled={busy}
        onClick={() => {
          setOpen(false);
          setPassword('');
          setError('');
          setFailure(null);
        }}
      >
        Ні, залишити
      </button>
    </form>
  );
}
