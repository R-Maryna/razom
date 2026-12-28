import { Link, useSearchParams } from 'react-router';
import { PageFrame } from '@/components/ui/PageFrame';
import { AuthGate } from '@/features/auth/AuthGate';
import { useMember } from '@/features/auth/session';
import { supabase } from '@/lib/supabase';
import { EventForm } from './EventForm';

export function CreateEventPage({ dialog }: { dialog: boolean }) {
  const member = useMember();
  const [params] = useSearchParams();
  // Перегляд форми без входу — лише в dev і лише без бази.
  const demo = import.meta.env.DEV && !supabase;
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
              <Link className="text-link" to="/events/new?preview=1">
                Демо: переглянути форму без входу
              </Link>
            </p>
          )}
        </>
      )}
    </PageFrame>
  );
}
