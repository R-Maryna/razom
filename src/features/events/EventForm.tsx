import { zodResolver } from '@hookform/resolvers/zod';
import { cloneElement, useId, useState, type ReactElement } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useLocation, useNavigate } from 'react-router';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/features/auth/session';
import { SettlementAutocomplete } from '@/features/settlements/SettlementAutocomplete';
import { PILOT } from '@/features/settlements/types';
import { formatStart, kyivDay, kyivLocal, kyivToUtc } from '@/lib/dates';
import type { EventInput } from './api';
import { categories } from './catalog';
import { CoverField, type PhotoChange } from './CoverField';
import { createEventSchema, type CreateEventValues } from './createSchema';
import { eventMessage, EventsFailure } from './errors';
import { useEventsApi, useRefresh } from './eventsContext';
import type { EventSummary } from './types';

function Field({ label, error, wide, children }: {
  label: string;
  error?: string;
  wide?: boolean;
  children: ReactElement<{ id?: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string }>;
}) {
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

function defaults(event?: EventSummary): CreateEventValues {
  const local = event ? kyivLocal(new Date(event.startsAt)) : '';
  return {
    title: event?.title ?? '',
    categoryId: event?.categoryId ?? categories[0].id,
    date: local.slice(0, 10),
    time: local ? local.slice(11) : '14:00',
    place: event?.place ?? '',
    description: event?.description ?? '',
    accessibilityNote: event?.accessibilityNote ?? '',
    capacity: String(event?.capacity ?? 8),
  };
}

/**
 * Створення й редагування. Нова зустріч спершу стає чернеткою: якщо фото не завантажилось,
 * введене не губиться — можна повторити або опублікувати без фото.
 */
export function EventForm({ event }: { event?: EventSummary }) {
  const api = useEventsApi();
  const refresh = useRefresh();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const { account } = useAuth();
  // Нова зустріч бере населений пункт із профілю; людина може його змінити.
  const [settlement, setSettlement] = useState(event?.settlement ?? account?.settlement ?? null);
  const [choosing, setChoosing] = useState(false);
  const [draftId, setDraftId] = useState(event?.id);
  const [coverFile, setCoverFile] = useState(event?.coverFile ?? null);
  const [photo, setPhoto] = useState<PhotoChange>(undefined);
  const [processing, setProcessing] = useState(false);
  const [confirming, setConfirming] = useState<CreateEventValues | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [photoFailed, setPhotoFailed] = useState(false);
  const isPublished = event?.status === 'published';
  // Сервер не дозволяє міняти ці поля, коли вже є учасники.
  const locked = isPublished && event.participantCount > 1;

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<CreateEventValues>({ resolver: zodResolver(createEventSchema), defaultValues: defaults(event) });
  const categoryId = useWatch({ control, name: 'categoryId' });

  const toInput = (v: CreateEventValues): EventInput => {
    const initial = defaults(event);
    // Незмінений час передаємо точно таким, як у базі.
    const sameTime = event && v.date === initial.date && v.time === initial.time;
    return {
      title: v.title,
      categoryId: v.categoryId,
      settlementId: settlement!.id,
      description: v.description,
      place: v.place,
      accessibilityNote: v.accessibilityNote,
      capacity: Number(v.capacity),
      startsAt: sameTime ? event.startsAt : kyivToUtc(v.date, v.time)!,
    };
  };

  const save = async (values: CreateEventValues, withPhoto: boolean) => {
    setBusy(true);
    setFailure('');
    setPhotoFailed(false);
    try {
      let id = draftId;
      if (id) await api.update(id, toInput(values));
      else {
        id = await api.createDraft(toInput(values));
        setDraftId(id);
      }
      if (withPhoto && photo !== undefined) {
        await api.setCover(id, photo, coverFile);
        setCoverFile(null);
        setPhoto(undefined);
      }
      if (!isPublished) await api.publish(id);
      await refresh();
      toast(isPublished ? 'Зміни збережено' : 'Зустріч опубліковано');
      await navigate(`/events/${id}`, { replace: true, state: location.state as unknown });
    } catch (error) {
      setFailure(eventMessage(error));
      setPhotoFailed(error instanceof EventsFailure && (error.code === 'UPLOAD_FAILED' || error.code === 'INVALID_COVER'));
      await refresh();
      setBusy(false);
    }
  };

  // Сервер перевіряє це сам; тут лише пояснюємо, чому кнопка недоступна.
  const blocker = choosing
    ? 'Підтвердіть або скасуйте вибір населеного пункту.'
    : !settlement
      ? 'Оберіть населений пункт і натисніть «Підтвердити».'
      : !settlement.is_active || !settlement.is_launched
        ? `Публікація тут поки недоступна. Оберіть ${PILOT.name}.`
        : '';

  const submit = handleSubmit((values) => {
    if (blocker) return;
    if (isPublished) return save(values, true);
    setConfirming(values);
  });

  return (
    <form className="form" noValidate onSubmit={(e) => void submit(e)} onChange={() => setConfirming(null)}>
      {locked && <p className="wide notice">Уже є учасники: категорію, населений пункт, дату, час і місце змінити не можна.</p>}
      <Field wide label="Назва зустрічі" error={errors.title?.message}>
        <input {...register('title')} maxLength={100} placeholder="Наприклад, граємо в шахи" />
      </Field>
      <Field label="Категорія" error={errors.categoryId?.message}>
        <select {...register('categoryId')} disabled={locked}>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </Field>
      <div className="wide">
        <SettlementAutocomplete
          variant="inline"
          context="event"
          value={settlement}
          onChange={(next) => {
            setSettlement(next);
            setConfirming(null);
          }}
          onPendingChange={setChoosing}
          disabled={locked}
        />
      </div>
      <CoverField categoryId={categoryId} initialUrl={event?.coverPath} onChange={setPhoto} onBusy={setProcessing} />
      <Field label="Дата" error={errors.date?.message}>
        <input type="date" min={kyivDay(new Date())} readOnly={locked} {...register('date')} />
      </Field>
      <Field label="Час (за Києвом)" error={errors.time?.message}>
        <input type="time" readOnly={locked} {...register('time')} />
      </Field>
      <Field wide label="Місце (громадське, не домашня адреса)" error={errors.place?.message}>
        <input {...register('place')} readOnly={locked} maxLength={160} placeholder="Наприклад, бібліотека" />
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

      {confirming ? (
        <div className="wide confirm" role="group" aria-label="Підтвердження публікації">
          <p>
            Опублікувати «{confirming.title}»? {formatStart(toInput(confirming).startsAt, new Date(), 'long')},{' '}
            {confirming.place}, {settlement?.name}. Зустріч побачать усі.
          </p>
          <button type="button" className="btn" disabled={busy || processing || Boolean(blocker)} onClick={() => void save(confirming, true)}>
            {busy ? 'Публікуємо…' : 'Так, опублікувати'}
          </button>
        </div>
      ) : (
        <button type="submit" className="btn wide" disabled={busy || processing || Boolean(blocker)}>
          {isPublished ? (busy ? 'Зберігаємо…' : 'Зберегти зміни') : 'Створити зустріч'}
        </button>
      )}
      {blocker && <p className="wide notice" role="status">{blocker}</p>}
      <p className="wide form-error" role="alert">
        {failure}
        {draftId && !isPublished && failure && ' Введене збережено як чернетку.'}
      </p>
      {photoFailed && (
        <button type="button" className="btn outline wide" disabled={busy} onClick={() => void handleSubmit((v) => (blocker ? undefined : save(v, false)))()}>
          {isPublished ? 'Зберегти без зміни фото' : 'Опублікувати без фото'}
        </button>
      )}
    </form>
  );
}
