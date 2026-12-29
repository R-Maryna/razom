'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useAuth, useMember } from '@/features/auth/session';
import { CreateEventLink } from '@/features/events/CreateEventLink';
import { noSubscribe, readStored, writeStored } from '@/lib/storage';

const BIG_TEXT_KEY = 'razom.bigText';

export function AppLayout({ children, dialog }: { children: ReactNode; dialog: ReactNode }) {
  const member = useMember();
  // На сервері сховища немає: спершу звичайний текст, після гідрації — вибір людини.
  const stored = useSyncExternalStore(noSubscribe, () => readStored(BIG_TEXT_KEY) === true, () => false);
  const [choice, setChoice] = useState<boolean | null>(null);
  const big = choice ?? stored;

  useEffect(() => {
    document.documentElement.classList.toggle('big-text', big);
  }, [big]);

  const toggleBig = () => {
    setChoice(!big);
    writeStored(BIG_TEXT_KEY, !big);
  };

  return (
    <>
      <a className="skip-link" href="#main">
        Перейти до вмісту
      </a>
      <header className="header">
        <div className="wrap header-inner">
          <Link className="logo" href="/" aria-label="Разом, головна">
            <span className="logo-mark" aria-hidden="true">
              <i />
              <i />
            </span>
            разом<span className="dot">.</span>
          </Link>
          <nav className="nav" aria-label="Основна навігація">
            <NavItem href="/">Зустрічі</NavItem>
            <NavItem href="/saved">Збережені</NavItem>
            <NavItem href="/my-events">Мої зустрічі</NavItem>
          </nav>
          <div className="account-tools">
            <button type="button" className="text-toggle" aria-label="Аа — більший текст" aria-pressed={big} onClick={toggleBig}>
              Аа
            </button>
            {member ? (
              <>
                <Link className="profile-btn" href="/profile">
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
            <Link href="/safety">Безпека</Link>
            <Link href="/terms">Умови</Link>
            <Link href="/privacy">Приватність</Link>
            <Link href="/contact">Контакти</Link>
          </nav>
          {process.env.NODE_ENV !== 'production' && <span>Демонстраційний дизайн · події вигадані</span>}
        </div>
      </footer>
      {dialog}
    </>
  );
}

function NavItem({ href, children }: { href: string; children: ReactNode }) {
  const active = usePathname() === href;
  return (
    <Link href={href} aria-current={active ? 'page' : undefined}>
      {children}
    </Link>
  );
}

function HeaderAuthLinks() {
  const { status } = useAuth();
  // Доки сесію не перевірено, не показуємо «Увійти» тому, хто вже увійшов.
  if (status === 'loading') return null;
  if (status === 'incomplete' || status === 'error') {
    return (
      <Link className="btn" href="/onboarding" scroll={false}>
        Завершити профіль
      </Link>
    );
  }
  return (
    <>
      <Link className="login-btn" href="/login" scroll={false}>
        Увійти
      </Link>
      <Link className="btn" href="/register" scroll={false}>
        Зареєструватися
      </Link>
    </>
  );
}
