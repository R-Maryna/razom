import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// jsdom не має модального режиму <dialog>.
/* eslint-disable @typescript-eslint/unbound-method -- доповнюємо прототип, методи не відриваються від об’єкта */
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
  this.open = true;
};
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
  this.open = false;
};

/* eslint-enable @typescript-eslint/unbound-method */

afterEach(() => {
  cleanup();
  localStorage.clear();
  document.documentElement.className = '';
});
