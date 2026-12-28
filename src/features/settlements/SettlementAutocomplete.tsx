import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from './icons';
import { SettlementSearch, type SettlementContext } from './SettlementSearch';
import { describeSettlement, type Settlement } from './types';

interface Props {
  value: Settlement | null;
  onChange: (value: Settlement) => void;
  context: SettlementContext;
  /** dialog — кнопка й модальне вікно (каталог); inline — поле всередині форми. */
  variant: 'dialog' | 'inline';
  disabled?: boolean;
  /** Вигляд кнопки у варіанті dialog: поле фільтра або міський бейдж. */
  trigger?: 'field' | 'badge';
  /** inline: чи триває зміна, яку ще не підтверджено й не скасовано. */
  onPendingChange?: (pending: boolean) => void;
  error?: string;
}

const LABEL = 'Населений пункт';

export function SettlementAutocomplete(props: Props) {
  return props.variant === 'dialog' ? <DialogPicker {...props} /> : <InlinePicker {...props} />;
}

function DialogPicker({ value, onChange, context, disabled, trigger = 'field' }: Props) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const button = (
    <button
      type="button"
      className={trigger === 'badge' ? 'city-tag place-badge' : 'place-trigger'}
      aria-haspopup="dialog"
      aria-labelledby={trigger === 'field' ? `${id}-label ${id}-value` : undefined}
      disabled={disabled}
      onClick={() => setOpen(true)}
    >
      <Icon name="pin" />
      <span id={`${id}-value`}>{value?.name ?? 'Оберіть населений пункт'}</span>
      <Icon name="down" />
    </button>
  );
  const dialog = open && (
    <PickerDialog
      value={value}
      context={context}
      onClose={() => setOpen(false)}
      onConfirm={(next) => {
        onChange(next);
        setOpen(false);
      }}
    />
  );
  if (trigger === 'badge') {
    return (
      <>
        {button}
        {dialog}
      </>
    );
  }
  return (
    <div className="field">
      <span id={`${id}-label`}>{LABEL}</span>
      {button}
      {dialog}
    </div>
  );
}

/** Нативний <dialog>: фокус усередині, Escape закриває без змін, фокус повертається на кнопку. */
function PickerDialog({ value, context, onClose, onConfirm }: {
  value: Settlement | null;
  context: SettlementContext;
  onClose: () => void;
  onConfirm: (value: Settlement) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current;
    const opener = document.activeElement;
    element?.showModal();
    input.current?.focus();
    return () => {
      element?.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      className="place-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="place-picker">
        <div className="place-head">
          <div>
            <h2 id={titleId}>Оберіть населений пункт</h2>
            <p>Знаходьте зустрічі у вашому місті, селищі або селі.</p>
          </div>
          <button type="button" className="place-close" aria-label="Закрити" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
        <SettlementSearch value={value} context={context} label="Пошук за назвою" inputRef={input} onConfirm={onConfirm} onCancel={onClose} />
      </div>
    </dialog>
  );
}

function InlinePicker({ value, onChange, context, disabled, onPendingChange, error }: Props) {
  const [editing, setEditing] = useState(false);
  const open = !disabled && (editing || !value);
  const input = useRef<HTMLInputElement>(null);
  const change = useRef<HTMLButtonElement>(null);
  const moved = useRef(false);

  // Фокус переносимо лише після дії людини, не під час першого показу форми.
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    (open ? input : change).current?.focus();
  }, [open]);

  const setOpen = (next: boolean) => {
    moved.current = true;
    setEditing(next);
    onPendingChange?.(next);
  };

  return (
    <div className="place-inline" role="group" aria-label={LABEL}>
      {value && (
        <>
          <p className="place-label">{LABEL}</p>
          <div className="place-current">
            <Icon name="pin" />
            <span>
              <strong>{value.name}</strong>
              <small>{describeSettlement(value)}</small>
            </span>
            {!open && !disabled && (
              <button ref={change} type="button" className="btn outline" onClick={() => setOpen(true)}>
                Змінити
              </button>
            )}
          </div>
        </>
      )}
      {value && !value.is_active && (
        <p className="place-hint">Цього населеного пункту вже немає в довіднику. Оберіть актуальний.</p>
      )}
      {open && (
        <SettlementSearch
          value={value}
          context={context}
          label={value ? 'Пошук за назвою' : LABEL}
          inputRef={input}
          onConfirm={(next) => {
            onChange(next);
            setOpen(false);
          }}
          onCancel={value ? () => setOpen(false) : undefined}
        />
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
