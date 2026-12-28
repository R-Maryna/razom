import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useToast } from '@/components/ui/toast';
import { messageFor } from '@/features/auth/authApi';
import { useAuth } from '@/features/auth/session';

export function SignOutButton() {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const leave = async () => {
    setBusy(true);
    try {
      // Спершу йдемо з приватної сторінки, потім завершуємо сесію.
      await navigate('/', { replace: true, flushSync: true });
      await signOut();
      toast('Ви вийшли');
    } catch (error) {
      setBusy(false);
      toast(messageFor(error));
    }
  };
  return (
    <button type="button" className="btn secondary" disabled={busy} onClick={() => void leave()}>
      Вийти
    </button>
  );
}
