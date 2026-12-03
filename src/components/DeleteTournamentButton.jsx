import React, { useEffect, useRef, useState } from 'react';
import ConfirmDeleteModal from './ConfirmDeleteModal.jsx';
import { deleteTournament } from '../services/tournaments.js';
import { useTournament } from '../context/TournamentContext.jsx';

const HOLD_MS = 1500;

// hold=true: мышью/пальцем турнир удаляется удержанием кнопки (медленно, пока
// человек решает; отпустил — заливка быстро откатывается). С клавиатуры и в
// режиме без удержания — обычное окно подтверждения.
export default function DeleteTournamentButton({ tournament, onDeleted, className = 'participant-remove-btn', label = 'Удалить турнир', hold = false }) {
  const { tournament: currentTournament, closeTournament } = useTournament();
  const [showConfirm, setShowConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState(null);
  const [holding, setHolding] = useState(false);
  const [nudge, setNudge] = useState(0);
  const pendingRef = useRef(false);
  const timerRef = useRef(null);
  const heldRef = useRef(false);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  async function handleConfirm() {
    if (pendingRef.current) return;
    pendingRef.current = true;
    setDeleting(true);
    setError(null);
    try {
      await deleteTournament(tournament);
    } catch (err) {
      setError(`Не удалось удалить турнир: ${err.message}`);
      return;
    } finally {
      pendingRef.current = false;
      setDeleting(false);
      setHolding(false);
    }
    setShowConfirm(false);
    if (currentTournament?.id === tournament.id) closeTournament();
    onDeleted();
  }

  function startHold(event) {
    if (event.button !== undefined && event.button !== 0) return;
    if (pendingRef.current) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    heldRef.current = false;
    setError(null);
    setHolding(true);
    timerRef.current = setTimeout(() => {
      heldRef.current = true;
      handleConfirm();
    }, HOLD_MS);
  }

  function cancelHold() {
    if (heldRef.current) return;
    clearTimeout(timerRef.current);
    setHolding(false);
  }

  const name = tournament.name || 'Без названия';

  if (hold) {
    return (
      <div className="hold-wrap">
        <button
          type="button"
          className={`${className} hold-btn` + (holding ? ' holding' : '')}
          style={{ '--hold-ms': `${HOLD_MS}ms` }}
          aria-label={`Удалить турнир ${name}. Удерживайте кнопку или нажмите Enter для подтверждения`}
          disabled={deleting}
          onPointerDown={startHold}
          onPointerUp={() => { if (!heldRef.current && holding) setNudge(n => n + 1); cancelHold(); }}
          onPointerCancel={cancelHold}
          onContextMenu={e => e.preventDefault()}
          onClick={e => {
            // detail === 0 — нажатие с клавиатуры: показываем окно подтверждения.
            if (e.detail === 0) { setError(null); setShowConfirm(true); }
          }}
        >
          {deleting ? 'Удаление…' : label}
          <span className="hold-fill" aria-hidden="true">{deleting ? 'Удаление…' : 'Удаляем…'}</span>
        </button>
        <div key={nudge} className={'hold-hint' + (nudge ? ' nudge' : '')}>Удерживайте, чтобы удалить</div>
        {error && !showConfirm && <div className="confirm-delete-error" role="alert">{error}</div>}
        {showConfirm && (
          <ConfirmDeleteModal
            title={`Удалить турнир «${name}»?`}
            description="Турнир, его участники и все результаты будут удалены из списка турниров и истории. Это действие нельзя отменить."
            busy={deleting}
            error={error}
            onConfirm={handleConfirm}
            onClose={() => { if (!pendingRef.current) setShowConfirm(false); }}
          />
        )}
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={`Удалить турнир ${name}`}
        onClick={() => { setError(null); setShowConfirm(true); }}
      >{label}</button>
      {showConfirm && (
        <ConfirmDeleteModal
          title={`Удалить турнир «${name}»?`}
          description="Турнир, его участники и все результаты будут удалены из списка турниров и истории. Это действие нельзя отменить."
          busy={deleting}
          error={error}
          onConfirm={handleConfirm}
          onClose={() => { if (!pendingRef.current) setShowConfirm(false); }}
        />
      )}
    </>
  );
}
