/** Не показує технічних деталей помилки користувачу. */
export function ErrorScreen({ embedded = false }: { embedded?: boolean }) {
  // Усередині оболонки вже є <main>.
  const Tag = embedded ? 'div' : 'main';
  return (
    <Tag className={embedded ? 'page' : 'wrap page'} role="alert">
      <title>Помилка — Разом</title>
      <h1>Щось пішло не так</h1>
      <p>Спробуйте оновити сторінку. Якщо помилка повториться, поверніться пізніше.</p>
      <p>
        <button type="button" className="button" onClick={() => window.location.reload()}>
          Оновити сторінку
        </button>{' '}
        {/* Повне перезавантаження, бо стан застосунку може бути пошкоджений. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a className="text-link" href="/">
          На головну
        </a>
      </p>
    </Tag>
  );
}
