import { useState, type InputHTMLAttributes, type ReactNode } from 'react';
import Link from 'next/link';

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p className="form-error" id={id}>
      {message}
    </p>
  ) : null;
}

const aria = (name: string, error?: string) => ({
  'aria-invalid': Boolean(error),
  'aria-describedby': error ? `auth-${name}-error` : undefined,
});

export function TextField({ label, error, ...input }: { label: string; error?: string; name: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <>
      <label>
        {label}
        <input {...input} {...aria(input.name, error)} />
      </label>
      <FieldError id={`auth-${input.name}-error`} message={error} />
    </>
  );
}

export function PasswordField({ label, error, hint, ...input }: { label: string; error?: string; hint?: string; name: string } & InputHTMLAttributes<HTMLInputElement>) {
  const [shown, setShown] = useState(false);
  const id = `auth-${input.name}`;
  const described = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ') || undefined;
  return (
    <>
      <div className="password-field">
        <label htmlFor={id}>{label}</label>
        <div className="password-box">
          <input {...input} id={id} type={shown ? 'text' : 'password'} aria-invalid={Boolean(error)} aria-describedby={described} autoCapitalize="none" spellCheck={false} />
          <button type="button" className="eye" aria-label="Показати пароль" aria-pressed={shown} aria-controls={id} onClick={() => setShown(!shown)}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {shown ? (
                <path d="m2 2 20 20M10.6 10.6a2 2 0 0 0 2.8 2.8M4 7.5A14 14 0 0 0 2 12s3.7 7 10 7a9 9 0 0 0 4.5-1.2M10 5.2A10 10 0 0 1 12 5c6.3 0 10 7 10 7a14 14 0 0 1-2.1 3" />
              ) : (
                <>
                  <path d="M2 12s3.7-7 10-7 10 7 10 7-3.7 7-10 7S2 12 2 12Z" />
                  <circle cx="12" cy="12" r="3" />
                </>
              )}
            </svg>
          </button>
        </div>
        {hint && (
          <span className="hint" id={`${id}-hint`}>
            {hint}
          </span>
        )}
      </div>
      <FieldError id={`${id}-error`} message={error} />
    </>
  );
}

export function ConsentField({ error, children, ...input }: { error?: string; children?: ReactNode; name: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <>
      <label className="check">
        <input type="checkbox" {...input} {...aria(input.name, error)} />
        <span>Приймаю умови користування та політику приватності</span>
      </label>
      <FieldError id={`auth-${input.name}-error`} message={error} />
      <p className="legal-links">
        <Link className="text-link" href="/terms">
          Умови
        </Link>
        <Link className="text-link" href="/privacy">
          Приватність
        </Link>
        {children}
      </p>
    </>
  );
}
