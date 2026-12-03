import React from 'react';
import MatchCard from './MatchCard.jsx';

// Все колонки одной высоты, матчи распределены через space-around — поэтому
// матч следующего раунда встаёт ровно посередине между двумя предыдущими.
export default function RoundColumn({ round, roundIdx, label, playerMeta, sport, editable, onConfirm, onNeedPenalty, onEdit, isFirst = false, isLast = false }) {
  return (
    <div className={'round-col' + (isFirst ? ' first' : '') + (isLast ? ' last' : '')}>
      <div className="round-label">{label}</div>
      <div className="round-matches">
        {round.map((match, mIdx) => (
          <div className="match-wrapper" key={mIdx}>
            <MatchCard
              variant="bracket"
              match={match}
              playerMeta={playerMeta}
              sport={sport}
              editable={editable}
              onConfirm={(s1, s2) => onConfirm(roundIdx, mIdx, s1, s2)}
              onNeedPenalty={(s1, s2) => onNeedPenalty(roundIdx, mIdx, s1, s2)}
              onEdit={() => onEdit(roundIdx, mIdx)}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
