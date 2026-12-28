import { Link, useLocation } from 'react-router';
import { useMember } from '@/features/auth/session';

export function CreateEventLink({ className }: { className: string }) {
  const member = useMember();
  const location = useLocation();
  return (
    <Link
      className={className}
      to={member ? '/events/new' : '/register?returnTo=%2Fevents%2Fnew'}
      state={{ background: location }}
      preventScrollReset
    >
      ＋ Створити зустріч
    </Link>
  );
}
