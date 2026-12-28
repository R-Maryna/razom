import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';
import { Link } from 'react-router';
import { activeCities } from '@/features/events/catalog';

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

export function CityField(select: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <label>
      Місто
      <select {...select}>
        {activeCities.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
    </label>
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
        <Link className="text-link" to="/terms">
          Умови
        </Link>
        <Link className="text-link" to="/privacy">
          Приватність
        </Link>
        {children}
      </p>
    </>
  );
}
