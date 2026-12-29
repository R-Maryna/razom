import Link from 'next/link';
import { useEntryPath, useMember } from '@/features/auth/session';

export function CreateEventLink({ className }: { className: string }) {
  const member = useMember();
  const entry = useEntryPath();
  return (
    <Link
      className={className}
      href={member ? '/events/new' : entry('/events/new')}
      scroll={false}
    >
      ＋ Створити зустріч
    </Link>
  );
}
