'use client';

import { useState } from 'react';
import { AuthGate } from '@/features/auth/AuthGate';
import { useAuth } from '@/features/auth/session';
import { BlockedList } from './BlockedList';
import { ConnectedApps } from './ConnectedApps';
import { DeleteAccount } from './DeleteAccount';
import { ProfileForm } from './ProfileForm';
import { SignOutButton } from './SignOutButton';

export function ProfilePage() {
  const { status, user, account } = useAuth();
  const [saved, setSaved] = useState(false);

  return (
    <div className="panel">
      <h1>Профіль</h1>
      {status === 'member' && account && user ? (
        <>
          <p>
            Пошта: <strong>{user.email}</strong>
            <br />
            Її бачите лише ви.
          </p>
          <ProfileForm account={account} needsConsent={false} submitLabel="Зберегти зміни" onSaved={() => setSaved(true)} />
          <p role="status">{saved && 'Зміни збережено.'}</p>
          <BlockedList />
          <ConnectedApps />
          <div className="stack">
            <SignOutButton />
            <DeleteAccount />
          </div>
        </>
      ) : (
        <AuthGate reason="Увійдіть, щоб переглянути свій профіль." returnTo="/profile" />
      )}
    </div>
  );
}
