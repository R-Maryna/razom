import { EventDetails } from '@/features/events/EventDetails';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EventDetails id={id} dialog={false} />;
}
