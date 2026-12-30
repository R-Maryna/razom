import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useToast } from '@/components/ui/toast';
import { messageFor } from '@/features/auth/authApi';
import { useAuth } from '@/features/auth/session';
import { usePage } from '@/lib/navigation';

export function SignOutButton() {
  const { signOut } = useAuth();
  const { leave } = usePage();
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const exit = async () => {
    setBusy(true);
    try {
      // Спершу йдемо з приватної сторінки, потім завершуємо сесію.
      await leave('/');
      await signOut();
      // Дані, відрендерені сервером для попередньої сесії, запитуємо наново.
      router.refresh();
      toast('Ви вийшли');
    } catch (error) {
      setBusy(false);
      toast(messageFor(error));
    }
  };
  return (
    <button type="button" className="btn secondary" disabled={busy} onClick={() => void exit()}>
      Вийти
    </button>
  );
}
