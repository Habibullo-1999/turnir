import React, { useRef, useState } from 'react';
import ConfirmDeleteModal from '../ConfirmDeleteModal.jsx';
import { parseScoreInput } from '../../utils/scoreInput.js';

export default function PenaltyModal({ ctx, onConfirm, onClose }) {
  const [p1, setP1] = useState('');
  const [p2, setP2] = useState('');
  const [error, setError] = useState(null);
  const scoreInputs = useRef([]);

  if (!ctx) return null;

  function close() {
    setP1(''); setP2(''); setError(null);
    onClose();
  }

  function handleConfirm() {
    const a = parseScoreInput(p1);
    const b = parseScoreInput(p2);
    if (scoreInputs.current.some(input => input?.validity.badInput) || ![a, b].every(Number.isInteger)) { setError('Введите целый счёт от 0 до 99.'); return; }
    if (a === b) { setError('Пенальти тоже равны — введите разные числа.'); return; }
    setP1(''); setP2(''); setError(null);
    onConfirm(a, b);
  }

  const field = (index, label, value, setValue) => (
    <label className="penalty-modal-row">
      <span className="penalty-modal-name">{label}</span>
      <input
        ref={input => { scoreInputs.current[index] = input; }}
        type="number"
        inputMode="numeric"
        min="0"
        max="99"
        placeholder="0"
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
        {field(0, ctx.t1, p1, setP1)}
        {field(1, ctx.t2, p2, setP2)}
      </div>
    </ConfirmDeleteModal>
  );
}
