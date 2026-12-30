'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams, useSelectedLayoutSegments } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ComponentProps, type MouseEvent, type ReactNode } from 'react';
import { isFramed } from './framed';
import { hardNavigate } from './hardNavigate';

interface Page {
  modalOpen: boolean;
  /** Адреса сторінки, що лежить під вікном (без вікна — поточна). */
  pageUrl: string;
  /** Переходить на адресу й чекає, доки вона справді відкриється. */
  leave: (path: string) => Promise<void>;
}

const PageContext = createContext<Page>({ modalOpen: false, pageUrl: '/', leave: () => Promise.resolve() });
export const usePage = () => useContext(PageContext);

export function PageProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const url = query ? `${pathname}?${query}` : pathname;
  // Перед перехопленим сегментом Next додає службовий, тому шукаємо по всьому списку.
  const modalOpen = useSelectedLayoutSegments('modal').some((segment) => segment.startsWith('(.)'));
  const [kept, setKept] = useState(url);
  if (!modalOpen && kept !== url) setKept(url);

  const router = useRouter();
  const waiting = useRef<{ path: string; done: () => void } | null>(null);
  useEffect(() => {
    if (waiting.current?.path !== pathname) return;
    waiting.current.done();
    waiting.current = null;
  }, [pathname]);
  const leave = useCallback(
    (path: string) =>
      new Promise<void>((done) => {
        if (path === pathname) return done();
        waiting.current = { path, done };
        router.replace(path);
      }),
    [pathname, router],
  );

  return <PageContext.Provider value={{ modalOpen, pageUrl: modalOpen ? kept : url, leave }}>{children}</PageContext.Provider>;
}

/** Фільтри сторінки під вікном не мають скидатися, коли адреса вже показує вікно. */
export function usePageSearchParams(): URLSearchParams {
  const live = useSearchParams();
  const { modalOpen, pageUrl } = usePage();
  return new URLSearchParams(modalOpen ? (pageUrl.split('?')[1] ?? '') : live.toString());
}

/** Окрема сторінка (пряме посилання), з якої перехід на «віконну» адресу не повинен відкривати вікно. */
function useStandalone() {
  const pathname = usePathname();
  const { modalOpen } = usePage();
  return !modalOpen && (isFramed(pathname) || pathname === '/auth/error');
}

export function useGo() {
  const router = useRouter();
  const standalone = useStandalone();
  return useCallback(
    (url: string, { replace = false } = {}) => {
      if (standalone && isFramed(url)) return hardNavigate(url, replace);
      const options = { scroll: !isFramed(url) };
      if (replace) router.replace(url, options);
      else router.push(url, options);
    },
    [router, standalone],
  );
}

type PageLinkProps = Omit<ComponentProps<'a'>, 'href'> & { href: string; replace?: boolean };

/** Посилання «на сторінку»: з окремої сторінки веде на окрему сторінку, з вікна — у вікно. */
export function PageLink({ href, replace = false, children, ...props }: PageLinkProps) {
  const standalone = useStandalone();
  if (!standalone || !isFramed(href)) {
    return (
      <Link {...props} href={href} replace={replace} scroll={false}>
        {children}
      </Link>
    );
  }
  const open = (event: MouseEvent<HTMLAnchorElement>) => {
    props.onClick?.(event);
    // Нова вкладка тощо — звичайна поведінка браузера.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    hardNavigate(href, replace);
  };
  return (
    <a {...props} href={href} onClick={open}>
      {children}
    </a>
  );
}
