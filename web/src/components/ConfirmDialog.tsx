import { useEffect, useRef, type ReactNode } from 'react';
import { cx } from '../lib/cx';
import ui from './ui.module.css';

interface Props {
  title: string;
  body?: ReactNode;
  cancelLabel: string;
  confirmLabel: string;
  danger?: boolean;
  stretchActions?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({
  title,
  body,
  cancelLabel,
  confirmLabel,
  danger,
  stretchActions,
  onConfirm,
  onCancel,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      className={ui.dialog}
      aria-labelledby="confirm-title"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      <h2 id="confirm-title" className={ui.dialogTitle}>
        {title}
      </h2>
      {body && <div className={ui.dialogBody}>{body}</div>}
      <div className={cx(ui.dialogActions, stretchActions && ui.dialogActionsStretch)}>
        <button type="button" className={cx(ui.btn, ui.outline)} onClick={onCancel}>
          {cancelLabel}
        </button>
        <button type="button" className={cx(ui.btn, danger ? ui.danger : ui.solid)} onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
