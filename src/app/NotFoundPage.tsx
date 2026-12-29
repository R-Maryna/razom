import Link from 'next/link';

export function NotFoundPage() {
  return (
    <>
      <title>Сторінку не знайдено — Разом</title>
      <h1>Сторінку не знайдено</h1>
      <p>Можливо, посилання застаріло або в адресі є помилка.</p>
      <p>
        <Link className="text-link" href="/">
          Перейти до зустрічей
        </Link>
      </p>
    </>
  );
}
