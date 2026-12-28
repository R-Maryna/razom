/** Не показує технічних деталей помилки користувачу. */
export function ErrorScreen() {
  return (
    <main className="wrap page" role="alert">
      <title>Помилка — Разом</title>
      <h1>Щось пішло не так</h1>
      <p>Спробуйте оновити сторінку. Якщо помилка повториться, поверніться пізніше.</p>
      <p>
        <button type="button" className="button" onClick={() => window.location.reload()}>
          Оновити сторінку
        </button>{' '}
        {/* Повне перезавантаження, бо стан застосунку може бути пошкоджений. */}
        <a className="text-link" href="/">
          На головну
        </a>
      </p>
    </main>
  );
}
