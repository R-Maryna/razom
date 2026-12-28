import { useEffect, useRef, useState } from 'react';

/** Незворотні дії — у два кроки, прямо на місці (без вікна поверх вікна). */
export function ConfirmButton({ label, question, confirmLabel, onConfirm, disabled, className = 'btn secondary' }: {
  label: string;
  question: string;
  confirmLabel: string;
  onConfirm: () => void;
  disabled?: boolean;
  className?: string;
}) {
  const [asking, setAsking] = useState(false);
  const confirm = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (asking) confirm.current?.focus();
  }, [asking]);

  if (!asking) {
    return (
      <button type="button" className={className} disabled={disabled} onClick={() => setAsking(true)}>
        {label}
      </button>
    );
  }
  return (
    <div className="confirm" role="group" aria-label={label}>
      <p>{question}</p>
      <button
        ref={confirm}
        type="button"
        className="btn"
        disabled={disabled}
        onClick={() => {
          setAsking(false);
          onConfirm();
        }}
      >
        {confirmLabel}
      </button>
      <button type="button" className="btn secondary" onClick={() => setAsking(false)}>
        Ні, залишити
      </button>
    </div>
  );
}
