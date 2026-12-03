import React, { useState } from 'react';
import ConfirmDeleteModal from '../ConfirmDeleteModal.jsx';

export default function PenaltyModal({ ctx, onConfirm, onClose }) {
  const [p1, setP1] = useState('');
  const [p2, setP2] = useState('');
  const [error, setError] = useState(null);

  if (!ctx) return null;

  function close() {
    setP1(''); setP2(''); setError(null);
    onClose();
  }

  function handleConfirm() {
    if (p1 === '' || p2 === '') { setError('Введите результат серии для обоих участников.'); return; }
    const a = parseInt(p1, 10);
    const b = parseInt(p2, 10);
    if (Number.isNaN(a) || Number.isNaN(b)) { setError('Введите корректные числа.'); return; }
    if (a === b) { setError('Пенальти тоже равны — введите разные числа.'); return; }
    setP1(''); setP2(''); setError(null);
    onConfirm(a, b);
  }

  const field = (label, value, setValue) => (
    <label className="penalty-modal-row">
      <span className="penalty-modal-name">{label}</span>
      <input
        type="number"
        inputMode="numeric"
        min="0"
        max="99"
        placeholder="–"
        value={value}
        onChange={e => setValue(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') handleConfirm(); }}
      />
    </label>
  );

  return (
    <ConfirmDeleteModal
      tone="primary"
      title="⚽ Серия пенальти"
      description={`Ничья ${ctx.s1} : ${ctx.s2} — определяем победителя по пенальти.`}
      confirmLabel="Подтвердить ✓"
      error={error}
      onConfirm={handleConfirm}
      onClose={close}
    >
      <div className="penalty-modal-rows">
        {field(ctx.t1, p1, setP1)}
        {field(ctx.t2, p2, setP2)}
      </div>
    </ConfirmDeleteModal>
  );
}
