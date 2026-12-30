import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ConfirmButton } from '@/components/ui/ConfirmButton';
import { useToast } from '@/components/ui/toast';
import { messageFor } from '@/features/auth/authApi';
import { useAuth } from '@/features/auth/session';

/** Застосунки ШІ з доступом до акаунта. Якщо їх немає або підключення вимкнено, розділу не видно. */
export function ConnectedApps() {
  const { api, user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const key = ['account', user?.id, 'apps'];
  const apps = useQuery({ queryKey: key, queryFn: api.listApps, retry: false });
  if (!apps.data?.length) return null;

  const disconnect = async (id: string) => {
    setBusy(true);
    try {
      await api.disconnectApp(id);
      await queryClient.invalidateQueries({ queryKey: key });
      toast('Застосунок відключено');
    } catch (error) {
      toast(messageFor(error));
    }
    setBusy(false);
  };

  return (
    <section aria-labelledby="apps-title">
      <h2 id="apps-title">Підключені застосунки</h2>
      <p>Вони бачать ваші зустрічі й можуть діяти від вашого імені.</p>
      <ul className="blocked">
        {apps.data.map((app) => (
          <li key={app.id}>
            {app.name}{' '}
            <ConfirmButton
              className="btn outline"
              label={`Відключити ${app.name}`}
              question={`Відключити «${app.name}»? Застосунок втратить доступ до вашого акаунта.`}
              confirmLabel="Так, відключити"
              disabled={busy}
              onConfirm={() => void disconnect(app.id)}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
