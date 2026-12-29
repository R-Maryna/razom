import { useSyncExternalStore, type ComponentProps, type MouseEvent } from 'react';
import { isFramed } from '@/lib/framed';

/**
 * Маленька заміна маршрутизатора Next для unit-тестів: повторює правило перехоплення з app/@modal —
 * перехід усередині сайту на «віконну» адресу лишає під вікном попередню сторінку.
 * Справжню поведінку Next перевіряють e2e.
 */
interface Entry {
  url: string;
  pageUrl: string;
}

let entries: Entry[] = [{ url: '/', pageUrl: '/' }];
let index = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

export function reset(url: string) {
  entries = [{ url, pageUrl: url }];
  index = 0;
}

export function navigate(url: string, { replace = false, hard = false } = {}) {
  const current = entries[index]!;
  const next = { url, pageUrl: !hard && isFramed(url) ? current.pageUrl : url };
  if (!replace) index += 1;
  entries = [...entries.slice(0, index), next];
  emit();
}

const back = () => {
  index = Math.max(0, index - 1);
  emit();
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const useEntry = () => useSyncExternalStore(subscribe, () => entries[index]!);
export const location = () => new URL(entries[index]!.url, 'http://test.local');

export const router = {
  push: (url: string) => navigate(url),
  replace: (url: string) => navigate(url, { replace: true }),
  back,
  refresh: () => {},
};

export const navigationMock = {
  useRouter: () => router,
  usePathname: () => new URL(useEntry().url, 'http://test.local').pathname,
  useSearchParams: () => new URL(useEntry().url, 'http://test.local').searchParams,
  useSelectedLayoutSegments: () => {
    const { url, pageUrl } = useEntry();
    return url === pageUrl ? [] : ['(.)modal'];
  },
};

export function Link({ href, replace, scroll, onClick, children, ...props }: ComponentProps<'a'> & { href: string; replace?: boolean; scroll?: boolean }) {
  return (
    <a
      {...props}
      data-scroll={scroll}
      href={href}
      onClick={(event: MouseEvent<HTMLAnchorElement>) => {
        onClick?.(event);
        event.preventDefault();
        navigate(href, { replace });
      }}
    >
      {children}
    </a>
  );
}

export function Image({ src, alt, preload, ...props }: Omit<ComponentProps<'img'>, 'src'> & { src: string | { src: string }; preload?: boolean }) {
  return <img {...props} data-preload={preload || undefined} alt={alt} src={typeof src === 'string' ? src : src.src} />;
}
