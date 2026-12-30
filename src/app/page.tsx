import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import heroImage from '@/assets/hero.webp';
import { CatalogPage } from '@/features/events/CatalogPage';
import { catalogData } from '@/features/events/server';
import { SITE_DESCRIPTION, SITE_TITLE } from '@/lib/site';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  // Варіанти з фільтрами (зокрема незапущені чи порожні міста) не індексуються.
  const filtered = Object.keys(await searchParams).length > 0;
  return {
    alternates: { canonical: '/' },
    openGraph: { type: 'website', siteName: 'Разом', locale: 'uk_UA', url: '/', title: SITE_TITLE, description: SITE_DESCRIPTION, images: [heroImage.src] },
    ...(filtered ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function Page({ searchParams }: Props) {
  const { place } = await searchParams;
  const queries = await catalogData(typeof place === 'string' ? place : undefined);
  return (
    <HydrationBoundary state={dehydrate(queries)}>
      <CatalogPage />
    </HydrationBoundary>
  );
}
