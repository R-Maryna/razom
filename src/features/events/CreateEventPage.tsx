import { zodResolver } from '@hookform/resolvers/zod';
import { useId, useState, type ReactElement, cloneElement } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router';
import { PageFrame } from '@/components/ui/PageFrame';
import { AuthGate } from '@/features/auth/AuthGate';
import { useMember } from '@/features/auth/session';
import { kyivDay } from '@/lib/dates';
import { activeCities, categories, defaultCity } from './catalog';
import { CoverField } from './CoverField';
import { createEventSchema, type CreateEventValues } from './createSchema';

export function CreateEventPage({ dialog }: { dialog: boolean }) {
  const member = useMember();
  const [params] = useSearchParams();
  const previewing = !member && import.meta.env.DEV && params.has('preview');

  return (
    <PageFrame title="Створити зустріч" dialog={dialog}>
      {import.meta.env.DEV && previewing && <p className="notice">Демоперегляд форми: ви не увійшли, нічого не буде опубліковано.</p>}
      {member || previewing ? (
        <CreateEventForm />
      ) : (
        <>
          <AuthGate reason="Щоб створити зустріч, потрібно зареєструватися." returnTo="/events/new" />
          {import.meta.env.DEV && (
            <p>
              <Link className="text-link" to="/events/new?preview=1">
                Демо: переглянути форму без входу
              </Link>
            </p>
          )}
        </>
      )}
    </PageFrame>
  );
}

function Field({ label, error, wide, children }: { label: string; error?: string; wide?: boolean; children: ReactElement<{ id?: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string }> }) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className={wide ? 'wide form-field' : 'form-field'}>
      <label htmlFor={id}>{label}</label>
      {cloneElement(children, { id, 'aria-invalid': Boolean(error), 'aria-describedby': error ? errorId : undefined })}
      {error && (
        <p className="form-error" id={errorId}>
          {error}
        </p>
      )}
    </div>
  );
}

function CreateEventForm() {
  const [status, setStatus] = useState('');
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<CreateEventValues>({
    resolver: zodResolver(createEventSchema),
    defaultValues: {
      title: '',
      categoryId: categories[0].id,
      cityId: defaultCity.id,
      date: '',
      time: '14:00',
      place: '',
      description: '',
      accessibilityNote: '',
      capacity: '8',
    },
  });
  const categoryId = useWatch({ control, name: 'categoryId' });

  return (
    <form
      className="form"
      noValidate
      onSubmit={(e) => void handleSubmit(() => setStatus('Дані заповнено правильно. Публікацію ще не підключено, тому зустріч не створено.'))(e)}
    >
      <Field wide label="Назва зустрічі" error={errors.title?.message}>
        <input {...register('title')} maxLength={100} placeholder="Наприклад, граємо в шахи" />
      </Field>
      <Field label="Категорія" error={errors.categoryId?.message}>
        <select {...register('categoryId')}>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Місто" error={errors.cityId?.message}>
        <select {...register('cityId')}>
          {activeCities.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </Field>
      <CoverField categoryId={categoryId} />
      <Field label="Дата" error={errors.date?.message}>
        <input type="date" min={kyivDay(new Date())} {...register('date')} />
      </Field>
      <Field label="Час (за Києвом)" error={errors.time?.message}>
        <input type="time" {...register('time')} />
      </Field>
      <Field wide label="Місце (громадське, не домашня адреса)" error={errors.place?.message}>
        <input {...register('place')} maxLength={160} placeholder="Наприклад, бібліотека" />
      </Field>
      <Field wide label="Опис" error={errors.description?.message}>
        <textarea {...register('description')} maxLength={1000} placeholder="Що плануєте робити?" />
      </Field>
      <Field wide label="Доступність (необов’язково)" error={errors.accessibilityNote?.message}>
        <input {...register('accessibilityNote')} maxLength={300} placeholder="Наприклад, вхід без сходів" />
      </Field>
      <Field wide label="Кількість місць (разом з вами)" error={errors.capacity?.message}>
        <input type="number" inputMode="numeric" min={2} max={50} {...register('capacity')} />
      </Field>
      <button type="submit" className="btn wide">
        Створити зустріч
      </button>
      <p className="wide notice-status" role="status">
        {status}
      </p>
    </form>
  );
}
