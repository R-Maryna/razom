import { useQuery } from '@tanstack/react-query';
import { getEventsApi } from '@/features/events/api';

/** Тимчасова сторінка етапу 0: перевіряє шлях даних. Погоджений дизайн — етап 1. */
export function HomePage() {
  const events = useQuery({
    queryKey: ['events', 'upcoming'],
    queryFn: async () => (await getEventsApi()).listUpcoming(),
  });

  return (
    <>
      <title>Разом — зустрічі у твоєму місті</title>
      <h1>Життя цікавіше разом.</h1>
      <p>Знайди компанію для того, що любиш. У твоєму місті.</p>
      <p role="status">
        {events.isPending && 'Завантаження…'}
        {events.isError && 'Каталог зустрічей ще не підключено.'}
        {events.isSuccess && `Демонстраційних зустрічей завантажено: ${events.data.length}`}
      </p>
    </>
  );
}
