'use client';

import { useSearchParams } from 'next/navigation';
import { PageFrame } from '@/components/ui/PageFrame';
import { AuthGate } from '@/features/auth/AuthGate';
import { useMember } from '@/features/auth/session';
import { PageLink } from '@/lib/navigation';
import { supabase } from '@/lib/supabase/client';
import { EventForm } from './EventForm';

export function CreateEventPage({ dialog }: { dialog: boolean }) {
  const member = useMember();
  const params = useSearchParams();
  // Перегляд форми без входу — лише в dev і лише без бази.
  const demo = process.env.NODE_ENV !== 'production' && !supabase;
  const previewing = demo && !member && params.has('preview');

  return (
    <PageFrame title="Створити зустріч" dialog={dialog}>
      {previewing && <p className="notice">Демоперегляд форми: ви не увійшли, нічого не буде опубліковано.</p>}
      {member || previewing ? (
        <EventForm />
      ) : (
        <>
          <AuthGate reason="Щоб створити зустріч, потрібно зареєструватися." returnTo="/events/new" />
          {demo && (
            <p>
              <PageLink className="text-link" href="/events/new?preview=1">
                Демо: переглянути форму без входу
              </PageLink>
            </p>
          )}
        </>
      )}
    </PageFrame>
  );
}
