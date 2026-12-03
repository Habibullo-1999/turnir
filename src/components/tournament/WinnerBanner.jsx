import React, { useState } from 'react';
import ConfettiEffect from './ConfettiEffect.jsx';
import ConfirmDeleteModal from '../ConfirmDeleteModal.jsx';
import { downloadTournamentJson } from '../../utils/exportTournament.js';
import { getTournamentWinner } from '../../utils/tournamentWinner.js';
import { FOOTBALL_DOUBLES } from '../../utils/sportConfig.js';

const habibTrophySrc = `${import.meta.env.BASE_URL}prince_habibu.jpg`;

// Подписи вынесены в пропсы: «реальный футбол» закрывает не турнир, а набор
// матчей, и его победитель — лучшая команда, а не чемпион турнира.
export default function WinnerBanner({
  tournament, celebrate, onNewTournament, onReopen, readOnly = false,
  label = 'Победитель турнира',
  icon = '🏆',
  subLabel = null,
  subText = null,
  reopenLabel = '↩️ Вернуть турнир (исправить)',
  newLabel = '🔁 Новый турнир',
  reopenPrompt = 'Вернуть турнир в игру и снять пометку "завершён"? Можно будет исправить любой матч.',
}) {
  const [confirmReopen, setConfirmReopen] = useState(false);
  const participantMeta = tournament.participantMeta || tournament.playerMeta || {};
  const winner = getTournamentWinner(tournament);
  const winnerMeta = participantMeta[winner];
  const winnerNameParts = [
    winner,
    ...(winnerMeta?.members || []),
  ].flatMap(name => String(name || '').split(/[&/+]/));
  const isHabibWinner = winnerNameParts.some(name => name.trim().toLocaleLowerCase('ru-RU') === 'хабиб');

  return (
    <>
      {celebrate && <ConfettiEffect key={winner} />}
      <div className={'card' + (celebrate ? ' celebrate' : '')} id="winner-section">
        {isHabibWinner ? (
          <img className="habib-trophy" src={habibTrophySrc} alt="Prince Habibu" />
        ) : (
          <span className="trophy" aria-hidden="true">{icon}</span>
        )}
        <div className="winner-label">{tournament.sport === FOOTBALL_DOUBLES ? 'Лучшая пара турнира' : label}</div>
        <div className="winner-name">{winner}</div>
        <div className="winner-sub">{subText || <>{subLabel || 'Чемпион турнира'} «{tournament.name}»</>}</div>
        <div className="winner-actions">
          {!readOnly && <button type="button" className="btn btn-primary btn-sm" onClick={onNewTournament}>{newLabel}</button>}
          <button type="button" className="btn btn-export" onClick={() => downloadTournamentJson(tournament)}>📤 Экспорт результатов</button>
          {!readOnly && <button type="button" className="btn btn-secondary" onClick={() => setConfirmReopen(true)}>{reopenLabel}</button>}
        </div>
      </div>
      {confirmReopen && (
        <ConfirmDeleteModal
          tone="primary"
          title="Вернуть в работу?"
          description={reopenPrompt}
          confirmLabel="Вернуть"
          onConfirm={() => { setConfirmReopen(false); onReopen(); }}
          onClose={() => setConfirmReopen(false)}
        />
      )}
    </>
  );
}
