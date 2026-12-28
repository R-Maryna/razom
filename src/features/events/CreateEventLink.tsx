import { Link, useLocation } from 'react-router';
import { useEntryPath, useMember } from '@/features/auth/session';

export function CreateEventLink({ className }: { className: string }) {
  const member = useMember();
  const entry = useEntryPath();
  const location = useLocation();
  return (
    <Link
      className={className}
      to={member ? '/events/new' : entry('/events/new')}
      state={{ background: location }}
      preventScrollReset
    >
      ＋ Створити зустріч
    </Link>
  );
}
