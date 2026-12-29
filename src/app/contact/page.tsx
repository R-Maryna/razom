import { PlaceholderPage } from '@/app/PlaceholderPage';
import { placeholders } from '@/app/placeholders';

export default function Page() {
  return <PlaceholderPage title={placeholders.find((p) => p.path === '/contact')!.title} />;
}
