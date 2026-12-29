import { hiddenPage } from '@/lib/site';
import { ProfilePage } from '@/features/profile/ProfilePage';

export const metadata = hiddenPage('Профіль');

export default function Page() {
  return <ProfilePage />;
}
