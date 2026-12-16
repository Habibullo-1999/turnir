import React, { useState } from 'react';
import FormatPicker from '../home/FormatPicker.jsx';
import { formatChangeLoss } from '../../utils/changeBracketFormat.js';

const LABELS = {
  playoff: 'Плей-офф',
  group: 'Групповой',
  'group+playoff': 'Группы + Плей-офф',
  league: 'Лига',
};

function matchesWord(count) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return 'матч';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'матча';
  return 'матчей';
}

export default function ChangeBracketFormat({ tournament, onChange }) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(null);
  const [error, setError] = useState(null);

  function apply(format, seed) {
    setError(null);
    setPending(null);
    try { onChange(format, seed); } catch (err) { setError(err.message); }
  }

  function choose(format) {
    if (format === tournament.format) return;
    const seed = Math.floor(Math.random() * 2 ** 32);
    const lost = formatChangeLoss(tournament, format, seed);
    if (lost > 0) setPending({ format, seed, lost });
    else apply(format, seed);
  }

  return <div>
    <button type="button" className="pause-btn" aria-expanded={open} onClick={() => setOpen(value => !value)}>
      ⇄ Сменить формат турнира
    </button>
    {open && <div className="card" style={{ marginTop: 10 }}>
      <div className="card-title">Формат текущего турнира</div>
      <FormatPicker value={pending?.format || tournament.format} onChange={choose} />
      <div className="field-hint">
        Участники остаются те же. Счёт сыгранных матчей переносится, если эти соперники встречаются и в новом формате.
      </div>
      {pending && <div className="form-error" role="alert" style={{ marginTop: 10 }}>
        ⚠️ При переходе на «{LABELS[pending.format]}» пропадёт {pending.lost} {matchesWord(pending.lost)}: в новом формате таких встреч нет.
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          <button type="button" className="btn btn-ghost-danger btn-sm" onClick={() => apply(pending.format, pending.seed)}>Всё равно сменить</button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPending(null)}>Отмена</button>
        </div>
      </div>}
      {error && <div className="participant-add-error" role="alert">{error}</div>}
    </div>}
  </div>;
}
