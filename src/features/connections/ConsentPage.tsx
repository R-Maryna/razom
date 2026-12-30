'use client';

import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { useCallback, useState } from 'react';
import { PageFrame } from '@/components/ui/PageFrame';
import { AuthGate } from '@/features/auth/AuthGate';
import { AuthFailure, messageFor } from '@/features/auth/authApi';
import { Redirect } from '@/features/auth/navigation';
import { useAuth } from '@/features/auth/session';
import { hardNavigate } from '@/lib/hardNavigate';

/** Хто отримає доступ: для програм на компʼютері — «цей пристрій», а не технічна адреса. */
function destination(url: string) {
  const { protocol, hostname } = new URL(url);
  if (['localhost', '127.0.0.1', '[::1]'].includes(hostname)) return 'програма на цьому пристрої';
  return protocol === 'https:' ? `сайт ${hostname}` : `програма «${protocol.slice(0, -1)}» на цьому пристрої`;
}

/** Згода на доступ застосунку ШІ. Сюди веде OAuth-сервер Supabase (docs/11-mcp.md). */
export function ConsentPage() {
  const id = useSearchParams().get('authorization_id') ?? '';
  const { status, user } = useAuth();
  return (
    <PageFrame title="Підключення застосунку" dialog={false}>
      {status === 'member' && user ? (
        <Consent key={user.id} id={id} email={user.email} />
      ) : (
        <AuthGate reason="Щоб підключити застосунок, увійдіть або створіть профіль." returnTo={`/oauth/consent?authorization_id=${id}`} />
      )}
    </PageFrame>
  );
}

function Consent({ id, email }: { id: string; email: string }) {
  const { api, user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);
  const request = useQuery({
    queryKey: ['account', user?.id, 'access-request', id],
    queryFn: () => (id ? api.loadAccessRequest(id) : Promise.reject(new AuthFailure('expired'))),
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
  const redirect = request.data && 'redirect' in request.data ? request.data.redirect : null;
  const leave = useCallback(() => hardNavigate(redirect!, true), [redirect]);

  if (request.isError) return <p role="alert">{messageFor(request.error)}</p>;
  if (redirect) return <Redirect go={leave} />;
  if (!request.data || 'redirect' in request.data) return <p role="status">Завантажуємо запит…</p>;

  const { app, returnsTo } = request.data;
  const answer = async (allow: boolean) => {
    setBusy(true);
    setFailure(null);
    try {
      hardNavigate(await api.answerAccessRequest(id, allow), true);
    } catch (error) {
      setFailure(error);
      setBusy(false);
    }
  };

  return (
    <>
      <p>
        Застосунок <strong className="any-wrap">«{app.name}»</strong> просить доступ до вашого акаунта <strong className="any-wrap">{email}</strong>.
      </p>
      <h2>Він зможе</h2>
      <ul>
        <li>бачити ваше імʼя, місто та електронну пошту;</li>
        <li>бачити зустрічі, на які ви записалися, які зберегли та які організовуєте;</li>
        <li>бачити, кого ви заблокували;</li>
        <li>записувати вас на зустрічі та скасовувати запис;</li>
        <li>публікувати й скасовувати зустрічі від вашого імені, видаляти ваші чернетки.</li>
      </ul>
      <h2>Він не зможе</h2>
      <ul>
        <li>бачити імена учасників ваших зустрічей;</li>
        <li>змінювати профіль, пошту чи пароль або видаляти акаунт.</li>
      </ul>
      <p className="notice">
        Доступ отримає <strong className="any-wrap">{destination(returnsTo)}</strong>. Назву застосунок вказує сам, ми її не перевіряємо.
        Дозволяйте, лише якщо щойно самі почали це підключення.
      </p>
      <p>Відключити застосунок можна будь-коли у своєму профілі.</p>
      <div className="stack">
        <button type="button" className="btn" disabled={busy} onClick={() => void answer(true)}>
          Дозволити
        </button>
        <button type="button" className="btn secondary" disabled={busy} onClick={() => void answer(false)}>
          Не дозволяти
        </button>
      </div>
      <p className="form-error" role="alert">
        {failure ? messageFor(failure) : ''}
      </p>
    </>
  );
}
