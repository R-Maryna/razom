import { EditEventPage } from '@/features/events/EditEventPage';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EditEventPage id={id} dialog={false} />;
}
