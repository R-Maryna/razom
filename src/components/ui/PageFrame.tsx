'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Той самий вміст у двох виглядах: вікно поверх сторінки (перехід усередині сайту)
 * або окрема сторінка (пряме посилання). Нативний <dialog> тримає фокус і закривається по Escape.
 */
export function PageFrame({ title, dialog, children }: { title: string; dialog: boolean; children: ReactNode }) {
  if (dialog) return <RouteDialog title={title}>{children}</RouteDialog>;
  return (
    <div className="panel">
      <title>{`${title} — Разом`}</title>
      <h1>{title}</h1>
      {children}
    </div>
  );
}

function RouteDialog({ title, children }: { title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const router = useRouter();
  const close = () => router.back();

  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <div className="dialog">
        <div className="dialog-head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="close" aria-label="Закрити" onClick={close}>
            ×
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
