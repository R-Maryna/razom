import { dehydrate, HydrationBoundary, QueryClient } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { EventDetails } from '@/features/events/EventDetails';
import { eventKeys } from '@/features/events/keys';
import { eventMetadata } from '@/features/events/metadata';
import { getPublicEvent } from '@/features/events/server';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return eventMetadata(await getPublicEvent((await params).id));
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  const event = await getPublicEvent(id);
  // Гість без сесії не може мати тут чернетки: справжній 404. Із сесією вирішує браузер від імені людини.
  if (event === null && !(await cookies()).getAll().some((c) => /^sb-.*-auth-token/.test(c.name))) notFound();

  const queries = new QueryClient();
  if (event) queries.setQueryData(eventKeys.detail(id, 'guest'), event);
  return (
    <HydrationBoundary state={dehydrate(queries)}>
      <EventDetails id={id} dialog={false} />
    </HydrationBoundary>
  );
}
