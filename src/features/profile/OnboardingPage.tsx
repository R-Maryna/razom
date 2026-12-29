'use client';

import { PageFrame } from '@/components/ui/PageFrame';
import { AuthGate } from '@/features/auth/AuthGate';
import { Redirect, useFinishAuth, useReturnTo } from '@/features/auth/navigation';
import { useAuth } from '@/features/auth/session';
import { DeleteAccount } from './DeleteAccount';
import { ProfileForm } from './ProfileForm';
import { SignOutButton } from './SignOutButton';

export function OnboardingPage({ dialog }: { dialog: boolean }) {
  const returnTo = useReturnTo();
  const finish = useFinishAuth();
  const { status, account } = useAuth();

  if (status === 'member') return <Redirect go={() => finish(returnTo)} />;

  return (
    <PageFrame title="Заповніть профіль" dialog={dialog}>
      {status === 'incomplete' && account ? (
        <>
          <p>
            {account.name
              ? 'Ми оновили умови. Перегляньте їх і підтвердьте згоду.'
              : 'Інші бачитимуть ваше імʼя, коли ви організовуєте зустріч. Пошта лишається приватною.'}
          </p>
          <ProfileForm account={account} needsConsent submitLabel="Зберегти й продовжити" onSaved={() => finish(returnTo)} />
          <div className="stack">
            <SignOutButton />
            {/* Хто не приймає нові умови, теж має мати змогу піти. */}
            {account.name && <DeleteAccount />}
          </div>
        </>
      ) : (
        <AuthGate reason="Спочатку увійдіть, щоб заповнити профіль." returnTo={returnTo} />
      )}
    </PageFrame>
  );
}
