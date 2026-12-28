import { Link, NavLink, Outlet, ScrollRestoration } from 'react-router';

export function AppLayout() {
  return (
    <>
      <a className="skip-link" href="#main">
        Перейти до вмісту
      </a>
      <header className="site-header">
        <div className="wrap site-header__inner">
          <Link className="brand" to="/" aria-label="Разом, головна">
            разом.
          </Link>
          <nav className="site-nav" aria-label="Основна навігація">
            <NavLink to="/" end>
              Зустрічі
            </NavLink>
            <NavLink to="/saved">Збережені</NavLink>
            <NavLink to="/my-events">Мої зустрічі</NavLink>
          </nav>
        </div>
      </header>
      <main id="main" className="wrap page" tabIndex={-1}>
        <Outlet />
      </main>
      <ScrollRestoration />
    </>
  );
}
