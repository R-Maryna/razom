import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// Серверні тести йдуть без DOM.
const dom = typeof document !== 'undefined';

// jsdom не має модального режиму <dialog>.
/* eslint-disable @typescript-eslint/unbound-method -- доповнюємо прототип, методи не відриваються від об’єкта */
if (dom) {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false;
  };
}

/* eslint-enable @typescript-eslint/unbound-method */

afterEach(() => {
  if (!dom) return;
  cleanup();
  localStorage.clear();
  document.documentElement.className = '';
});

vi.mock('next/navigation', async () => (await import('./fakeRouter')).navigationMock);
vi.mock('next/link', async () => ({ default: (await import('./fakeRouter')).Link }));
vi.mock('next/image', async () => ({ default: (await import('./fakeRouter')).Image }));
vi.mock('@/lib/hardNavigate', async () => {
  const { navigate } = await import('./fakeRouter');
  return { hardNavigate: (url: string, replace = false) => navigate(url, { replace, hard: true }) };
});
