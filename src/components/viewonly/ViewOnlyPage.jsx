import React, { useCallback, useEffect, useState } from 'react';
import GroupStage from '../tournament/GroupStage.jsx';
import Bracket from '../tournament/Bracket.jsx';
import WinnerBanner from '../tournament/WinnerBanner.jsx';
import TurnikLadder from '../tournament/TurnikLadder.jsx';
import AmericanoBoard from '../tournament/AmericanoBoard.jsx';
import TeamMatchBoard from '../tournament/TeamMatchBoard.jsx';
import { DRAW_LABEL } from '../../utils/teamMatchLog.js';
import { getTournament } from '../../services/tournaments.js';
import { getSportConfig } from '../../utils/sportConfig.js';
import { getTournamentWinner } from '../../utils/tournamentWinner.js';
import { getSportTheme, iconClass } from '../../utils/sportTheme.js';

const FORMAT_LABEL = { playoff: '🏆 Плей-офф', group: '📊 Групповой', 'group+playoff': '📊→🏆 Группы + Плей-офф', league: '🏅 Лига' };
const REFRESH_SECONDS = 30;
const noop = () => {};

export default function ViewOnlyPage({ id }) {
  const [tournament, setTournament] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [countdown, setCountdown] = useState(REFRESH_SECONDS);

  const load = useCallback(() => {
    getTournament(id)
      .then(found => {
        if (!found) setNotFound(true);
        else { setTournament(found); setNotFound(false); }
      })
      .catch(() => { /* transient error: keep showing the last good snapshot */ });
  }, [id]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const tick = setInterval(() => {
      setCountdown(c => {
        if (c <= 1) { load(); return REFRESH_SECONDS; }
        return c - 1;
      });
    }, 1000);
    return () => clearInterval(tick);
  }, [load]);

  function refreshNow() {
    load();
    setCountdown(REFRESH_SECONDS);
  }

  if (notFound) {
    return (
      <div className="container">
        <div className="card vo-empty">
          <div className="vo-empty-icon" aria-hidden="true">🔍</div>
          <div className="vo-empty-title">Турнир не найден</div>
          <div className="vo-empty-text">Возможно, его удалили или ссылка скопирована не полностью.</div>
          <a className="btn btn-secondary" href="#/">На главную</a>
        </div>
      </div>
    );
  }
  if (!tournament) {
    return (
      <div className="container" aria-busy="true" aria-label="Загрузка турнира…">
        <div className="skeleton" style={{ height: 150 }} />
        <div className="skeleton" style={{ height: 320 }} />
      </div>
    );
  }

  const cfg = getSportConfig(tournament.sport);
  const isTurnik = cfg.engine === 'turnik-ladder';
  const isAmericano = cfg.engine === 'americano';
  const isBracketGroup = cfg.engine === 'bracket-group';
  const isTeamMatchLog = cfg.engine === 'team-match-log';
  const isGroupFormat = tournament.format === 'group' || tournament.format === 'group+playoff' || tournament.format === 'league';

  return (
    <div>
      <div className="view-only-banner">
        {tournament.status === 'active' && <span className="live-dot" />}
        {tournament.status === 'finished' ? 'Турнир завершён · режим просмотра' : tournament.status === 'paused' ? '⏸ Турнир на паузе · режим просмотра' : 'LIVE · режим просмотра'}
      </div>
      <div className="container">
        <div className="vo-hero" style={{ '--accent': getSportTheme(tournament.sport).accent }}>
          <div className={iconClass('page-head-icon vo-hero-icon', cfg.icon)} aria-hidden="true">{cfg.icon}</div>
          <div className="vo-hero-name">{tournament.name || 'Турнир'}</div>
          <div className="vo-hero-sub">
            {isTurnik ? `${cfg.icon} Турник`
              : isAmericano ? `${cfg.icon} ${tournament.format === 'league' ? 'Лига · дома и в гостях' : 'Американо'}`
              : isTeamMatchLog ? `${cfg.icon} Реальный футбол`
              : (FORMAT_LABEL[tournament.format] || '')} · {(tournament.players || []).length} {cfg.unitNoun}
          </div>
          <div className="vo-refresh">
            <span>Обновление через {countdown} сек</span>
            <div className="vo-refresh-bar"><div className="vo-refresh-bar-fill" style={{ width: `${(countdown / REFRESH_SECONDS) * 100}%` }} /></div>
            <button type="button" className="vo-refresh-btn" onClick={refreshNow}>↻ Обновить</button>
          </div>
        </div>

        {isTurnik && <TurnikLadder tournament={tournament} editable={false} />}
        {isAmericano && <AmericanoBoard tournament={tournament} editable={false} />}
        {isTeamMatchLog && <TeamMatchBoard tournament={tournament} editable={false} />}
        {isBracketGroup && (
          <>
            {isGroupFormat && tournament.groups?.length > 0 && (
              <GroupStage tournament={tournament} editable={false} onConfirmMatch={noop} onEditMatch={noop} onAdvance={noop} />
            )}
            {tournament.rounds?.length > 0 && (
              <Bracket tournament={tournament} editable={false} onConfirm={noop} onNeedPenalty={noop} onEdit={noop} />
            )}
          </>
        )}
        {tournament.status === 'finished' && getTournamentWinner(tournament) && (
          <WinnerBanner
            tournament={tournament}
            celebrate={false}
            readOnly
            {...(isTeamMatchLog ? {
              label: tournament.winner === DRAW_LABEL ? 'Итог матча' : 'Победитель матча',
              icon: tournament.winner === DRAW_LABEL ? '🤝' : '🏆',
            } : {})}
          />
        )}
      </div>
    </div>
  );
}
