import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, ScrollRestoration, useLocation } from 'react-router';
import { useAuth, useMember } from '@/features/auth/session';
import { CreateEventLink } from '@/features/events/CreateEventLink';
import { readStored, writeStored } from '@/lib/storage';

const BIG_TEXT_KEY = 'razom.bigText';

export function AppLayout({ children, dialog }: { children: ReactNode; dialog: ReactNode }) {
  const member = useMember();
  const [big, setBig] = useState(() => readStored(BIG_TEXT_KEY) === true);

  useEffect(() => {
    document.documentElement.classList.toggle('big-text', big);
    writeStored(BIG_TEXT_KEY, big);
  }, [big]);

  return (
    <>
      <a className="skip-link" href="#main">
        Перейти до вмісту
      </a>
      <header className="header">
        <div className="wrap header-inner">
          <Link className="logo" to="/" aria-label="Разом, головна">
            <span className="logo-mark" aria-hidden="true">
              <i />
              <i />
            </span>
            разом<span className="dot">.</span>
          </Link>
          <nav className="nav" aria-label="Основна навігація">
            <NavLink to="/" end>
              Зустрічі
            </NavLink>
            <NavLink to="/saved">Збережені</NavLink>
            <NavLink to="/my-events">Мої зустрічі</NavLink>
          </nav>
          <div className="account-tools">
            <button type="button" className="text-toggle" aria-label="Аа — більший текст" aria-pressed={big} onClick={() => setBig(!big)}>
              Аа
            </button>
            {member ? (
              <>
                <Link className="profile-btn" to="/profile">
                  <span className="avatar" aria-hidden="true">
                    {member.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="profile-name">{member.name}</span>
                </Link>
                <CreateEventLink className="btn header-create" />
              </>
            ) : (
              <HeaderAuthLinks />
            )}
          </div>
        </div>
      </header>
      <main id="main" className="wrap main" tabIndex={-1}>
        {children}
      </main>
      <footer className="footer">
        <div className="wrap">
          <strong>разом. · join.in.ua</strong>
          <nav aria-label="Довідка">
            <Link to="/safety">Безпека</Link>
            <Link to="/terms">Умови</Link>
            <Link to="/privacy">Приватність</Link>
            <Link to="/contact">Контакти</Link>
          </nav>
          {import.meta.env.DEV && <span>Демонстраційний дизайн · події вигадані</span>}
        </div>
      </footer>
      {dialog}
      <ScrollRestoration />
    </>
  );
}

function HeaderAuthLinks() {
  const location = useLocation();
  const { status } = useAuth();
  const background = (location.state as { background?: unknown } | null)?.background ?? location;
  // Доки сесію не перевірено, не показуємо «Увійти» тому, хто вже увійшов.
  if (status === 'loading') return null;
  if (status === 'incomplete' || status === 'error') {
    return (
      <Link className="btn" to="/onboarding" state={{ background }} preventScrollReset>
        Завершити профіль
      </Link>
    );
  }
  return (
    <>
      <Link className="login-btn" to="/login" state={{ background }} preventScrollReset>
        Увійти
      </Link>
      <Link className="btn" to="/register" state={{ background }} preventScrollReset>
        Зареєструватися
      </Link>
    </>
  );
}
