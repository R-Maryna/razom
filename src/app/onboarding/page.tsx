import { hiddenPage } from '@/lib/site';
import { OnboardingPage } from '@/features/profile/OnboardingPage';

export const metadata = hiddenPage('Заповніть профіль');

export default function Page() {
  return <OnboardingPage dialog={false} />;
}
