import React, { useEffect, useId, useRef } from 'react';

// Универсальное окно подтверждения на нативном <dialog>: Esc закрывает,
// фокус удерживается внутри. tone="danger" — для удаления, "primary" — для
// обычных действий (вернуть турнир, изменить счёт).
export default function ConfirmDeleteModal({
  title, description, error, busy = false, confirmLabel = 'Удалить', busyLabel = 'Удаление…',
  tone = 'danger', children = null, onConfirm, onClose,
}) {
  const dialogRef = useRef(null);
  const cancelRef = useRef(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    cancelRef.current.focus();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="confirm-delete-dialog"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      aria-busy={busy}
      onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
      onClick={event => { if (event.target === dialogRef.current && !busy) onClose(); }}
    >
      <div id={titleId} className="penalty-modal-title">{title}</div>
      <div id={descriptionId} className="penalty-modal-subtitle">{description}</div>
      {children}
      {error && <div className="confirm-delete-error" role="alert">{error}</div>}
      <div className="confirm-delete-controls">
        <button type="button" className={`btn ${tone === 'danger' ? 'btn-danger' : 'btn-primary'}`} disabled={busy} onClick={onConfirm}>{busy ? busyLabel : confirmLabel}</button>
        <button ref={cancelRef} type="button" className="btn btn-secondary" disabled={busy} onClick={onClose}>Отмена</button>
      </div>
    </dialog>
  );
}
