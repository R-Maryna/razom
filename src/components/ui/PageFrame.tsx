'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Той самий вміст у двох виглядах: вікно поверх сторінки (перехід усередині сайту)
 * або окрема сторінка (пряме посилання). Нативний <dialog> тримає фокус і закривається по Escape.
 */
interface Props {
  title: string;
  dialog: boolean;
  /** Екрани входу: логотип і заголовок по центру. */
  brand?: boolean;
  children: ReactNode;
}

const Brand = () => (
  <div className="logo auth-logo" aria-hidden="true">
    <span className="logo-mark">
      <i />
      <i />
    </span>
    разом<span className="dot">.</span>
  </div>
);

export function PageFrame({ title, dialog, brand, children }: Props) {
  if (dialog)
    return (
      <RouteDialog title={title} brand={brand}>
        {children}
      </RouteDialog>
    );
  return (
    <div className={brand ? 'panel auth-card' : 'panel'}>
      {brand && <Brand />}
      <h1>{title}</h1>
      {children}
    </div>
  );
}

function RouteDialog({ title, brand, children }: Omit<Props, 'dialog'>) {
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
      className={brand ? 'modal auth-modal' : 'modal'}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <div className="dialog">
        <div className="dialog-head">
          {brand ? <Brand /> : <h2 id={titleId}>{title}</h2>}
          <button type="button" className="close" aria-label="Закрити" onClick={close}>
            ×
          </button>
        </div>
        {brand && (
          <h2 className="auth-title" id={titleId}>
            {title}
          </h2>
        )}
        {children}
      </div>
    </dialog>
  );
}
