import React from 'react';
import ConfirmDeleteModal from '../ConfirmDeleteModal.jsx';

export default function EditScoreConfirmModal({ ctx, onConfirm, onClose }) {
  if (!ctx) return null;

  return (
    <ConfirmDeleteModal
      tone="primary"
      title="✏️ Изменить счёт?"
      description={`${ctx.label ? `Матч: ${ctx.label}. ` : ''}Текущий счёт будет очищен, и вы сможете ввести новый.`}
      confirmLabel="Изменить"
      onConfirm={onConfirm}
      onClose={onClose}
    />
  );
}
