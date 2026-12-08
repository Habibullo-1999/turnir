import React, { useEffect, useRef } from 'react';
import StandingsTable from '../tournament/StandingsTable.jsx';
import MatchCard from '../tournament/MatchCard.jsx';
import TurnikLadder from '../tournament/TurnikLadder.jsx';
import AmericanoBoard from '../tournament/AmericanoBoard.jsx';
import TeamMatchBoard from '../tournament/TeamMatchBoard.jsx';
import { computeGroupTours, computeLeagueTours } from '../../utils/groups.js';
import { getSportConfig } from '../../utils/sportConfig.js';
import { DRAW_LABEL } from '../../utils/teamMatchLog.js';
import { getTournamentWinner } from '../../utils/tournamentWinner.js';

// Карточка завершённого турнира. `focus` (см. utils/playerMatches.js) —
// матч, который нужно подсветить и к которому прокрутить; `nav` — переход
// к предыдущему/следующему матчу игрока прямо из окна.
function Focusable({ on, children }) {
  return on ? <div className="hm-focus">{children}</div> : children;
}

export default function HistoryModal({ entry, onClose, focus = null, nav = null }) {
  const innerRef = useRef(null);
  const cfg = getSportConfig(entry.sport);
  const winner = getTournamentWinner(entry);
  const isBracketGroup = cfg.engine === 'bracket-group';
  const participantMeta = entry.participantMeta || entry.playerMeta;
  const groups = entry.groups || [];
  const rounds = entry.rounds || [];
  const isLeague = entry.format === 'league';
  const focusKey = focus ? `${entry.id}:${JSON.stringify(focus)}` : entry.id;

  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape') onClose();
      if (nav && event.key === 'ArrowLeft' && nav.onPrev) nav.onPrev();
      if (nav && event.key === 'ArrowRight' && nav.onNext) nav.onNext();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, nav]);

  useEffect(() => {
    const target = innerRef.current?.querySelector('.hm-focus');
    if (target) target.scrollIntoView({ block: 'center', behavior: 'smooth' });
    else innerRef.current?.parentElement?.scrollTo({ top: 0 });
  }, [focusKey]);

  return (
    <div className="history-modal-overlay" onClick={onClose}>
      <div className="history-modal-inner" ref={innerRef} onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={entry.name || 'Турнир'}>
        <div className="history-modal-header">
          <div>
            <div className="history-modal-title">{entry.name || 'Турнир'}</div>
            <div className="history-modal-subtitle">{entry.date} · {(entry.players || []).length} {cfg.unitNoun} · {cfg.engine === 'team-match-log' && winner === DRAW_LABEL ? '🤝' : '🏆'} {winner || '—'}</div>
          </div>
          <div className="history-modal-actions">
            {nav && (
              <div className="hm-nav" aria-label="Матчи игрока">
                <button type="button" className="hm-nav-btn" onClick={nav.onPrev} disabled={!nav.onPrev} aria-label="Предыдущий матч">←</button>
                <span className="hm-nav-label">{nav.label}</span>
                <button type="button" className="hm-nav-btn" onClick={nav.onNext} disabled={!nav.onNext} aria-label="Следующий матч">→</button>
              </div>
            )}
            <button className="btn btn-secondary btn-sm" onClick={onClose}>✕ Закрыть</button>
          </div>
        </div>

        {cfg.engine === 'turnik-ladder' && <TurnikLadder tournament={entry} editable={false} />}
        {cfg.engine === 'americano' && <AmericanoBoard key={focusKey} tournament={entry} editable={false} focus={focus} />}
        {cfg.engine === 'team-match-log' && (
          <Focusable on={focus?.kind === 'team'}><TeamMatchBoard tournament={entry} editable={false} /></Focusable>
        )}

        {isBracketGroup && groups.length > 0 && (
          <div className="history-modal-groups">
            {groups.map((group, gIdx) => {
              const tours = isLeague ? computeLeagueTours(group) : computeGroupTours(group);
              return (
                <div className="group-block" key={gIdx}>
                  <div className="group-name">{isLeague ? '🏅 Лига' : group.name}</div>
                  <StandingsTable group={group} sport={entry.sport} />
                  <div className="group-tours">
                    {tours.map((matchIndices, tIdx) => (
                      <div className="group-tour" key={tIdx}>
                        <div className="group-tour-label">Тур {tIdx + 1}</div>
                        <div className="group-tour-matches">
                          {matchIndices.map(mIdx => (
                            <Focusable key={mIdx} on={focus?.kind === 'group' && focus.g === gIdx && focus.m === mIdx}>
                              <MatchCard variant="group" match={group.matches[mIdx]} playerMeta={participantMeta} sport={entry.sport} editable={false} />
                            </Focusable>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {isBracketGroup && rounds.length > 0 && (
          <>
            {groups.length > 0 && <div className="history-modal-section-label">🏆 Плей-офф</div>}
            <div className="bracket-scroll">
              <div className="bracket">
                {rounds.map((round, rIdx) => (
                  <React.Fragment key={rIdx}>
                    <div className="round-col">
                      <div className="round-label">{(entry.roundLabels || [])[rIdx] || `Раунд ${rIdx + 1}`}</div>
                      <div className="round-matches">
                        {round.map((match, mIdx) => (
                          <React.Fragment key={mIdx}>
                            {mIdx > 0 && <div style={{ height: Math.pow(2, rIdx) * 10 }} />}
                            <div className={'match-wrapper' + (focus?.kind === 'round' && focus.r === rIdx && focus.m === mIdx ? ' hm-focus' : '')}>
                              <MatchCard variant="bracket" match={match} playerMeta={participantMeta} sport={entry.sport} editable={false} />
                            </div>
                          </React.Fragment>
                        ))}
                      </div>
                    </div>
                    {rIdx < rounds.length - 1 && <div style={{ width: 24, flexShrink: 0 }} />}
                  </React.Fragment>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
