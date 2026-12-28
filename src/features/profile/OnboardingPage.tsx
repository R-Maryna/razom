import { Navigate, useLocation } from 'react-router';
import { PageFrame } from '@/components/ui/PageFrame';
import { AuthGate } from '@/features/auth/AuthGate';
import { useFinishAuth, useReturnTo } from '@/features/auth/navigation';
import { useAuth } from '@/features/auth/session';
import { ProfileForm } from './ProfileForm';
import { SignOutButton } from './SignOutButton';

export function OnboardingPage({ dialog }: { dialog: boolean }) {
  const returnTo = useReturnTo();
  const location = useLocation();
  const finish = useFinishAuth();
  const { status, account } = useAuth();

  if (status === 'member') return <Navigate to={returnTo} replace state={location.state as unknown} />;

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
          </div>
        </>
      ) : (
        <AuthGate reason="Спочатку увійдіть, щоб заповнити профіль." returnTo={returnTo} />
      )}
    </PageFrame>
  );
}
