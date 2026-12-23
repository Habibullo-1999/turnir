import React, { useCallback, useEffect, useState } from 'react';
import { listUnfinished } from '../../services/tournaments.js';
import { useTournament } from '../../context/TournamentContext.jsx';
import { getSportConfig, FOOTBALL } from '../../utils/sportConfig.js';
import { getSportTheme, iconClass } from '../../utils/sportTheme.js';
import { getScores, getTeams, hasTeams } from '../../utils/teamMatchLog.js';
import { timeAgo } from '../../utils/format.js';
import DeleteTournamentButton from '../DeleteTournamentButton.jsx';

const FORMAT_LABEL = { playoff: 'Плей-офф', group: 'Групповой', 'group+playoff': 'Группы + плей-офф', league: 'Лига' };

function describe(t) {
  const cfg = getSportConfig(t.sport);
  let label;
  if (cfg.engine === 'turnik-ladder') label = `Раунд ${t.round || 1}`;
  else if (cfg.engine === 'americano') label = t.format === 'league' ? 'Лига · дома и в гостях' : 'Американо';
  else if (cfg.engine === 'team-match-log') {
    if (hasTeams(t)) {
      const [a, b] = getScores(t);
      const [t1, t2] = getTeams(t);
      label = `${t1.name} ${a} : ${b} ${t2.name}`;
    } else label = 'Команды не разделены';
  } else label = FORMAT_LABEL[t.format] || t.format || '';
  return `${label} · ${(t.players || []).length} ${cfg.unitNoun}`;
}

export default function ActiveTournamentsList({ sport, onOpen, emptyText = null }) {
  const { openTournament } = useTournament();
  const [tournaments, setTournaments] = useState([]);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [openingId, setOpeningId] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    listUnfinished()
      .then(list => setTournaments(sport ? list.filter(t => (t.sport || FOOTBALL) === sport) : list))
      .catch(err => setError(`Не удалось загрузить список турниров: ${err.message}`))
      .finally(() => setLoading(false));
  }, [sport]);

  useEffect(() => { load(); }, [load]);

  async function handleContinue(t) {
    setOpeningId(t.id);
    try {
      await openTournament(t.id);
      onOpen();
    } finally {
      setOpeningId(null);
    }
  }

  if (loading) {
    return emptyText ? <div className="skeleton" style={{ height: 160 }} aria-hidden="true" /> : null;
  }

  if (error) {
    return (
      <div className="form-error" role="alert">
        ⚠️ {error}{' '}
        <button type="button" className="btn btn-secondary btn-sm" onClick={load}>Повторить</button>
      </div>
    );
  }

  if (!tournaments.length) {
    return emptyText ? (
      <div className="card vo-empty">
        <div className="vo-empty-icon" aria-hidden="true">🏟️</div>
        <div className="vo-empty-text">{emptyText}</div>
      </div>
    ) : null;
  }

  const sections = [
    { title: 'Активные турниры', items: tournaments.filter(t => t.status !== 'paused') },
    { title: 'На паузе', items: tournaments.filter(t => t.status === 'paused') },
  ].filter(section => section.items.length > 0);

  return sections.map(({ title, items }) => (
    <div className="card" key={title}>
      <div className="card-title">{title}</div>
      <div className="saves-list">
        {items.map(t => {
          const cfg = getSportConfig(t.sport);
          const accent = getSportTheme(t.sport).accent;
          const updated = timeAgo(t.updatedAt || t.createdAt);
          return (
            <div className="save-item" key={t.id} style={{ '--accent': accent }}>
              <span className={iconClass('save-item-icon', cfg.icon)} aria-hidden="true">{cfg.icon}</span>
              <div className="save-item-info">
                <div className="save-item-name">{t.name || 'Без названия'}</div>
                <div className="save-item-meta">{describe(t)}{updated ? ` · ${updated}` : ''}</div>
              </div>
              <div className="tournament-list-actions">
                <button type="button" className="btn btn-primary btn-sm save-item-continue" disabled={Boolean(openingId)} onClick={() => handleContinue(t)}>
                  {openingId === t.id ? 'Открываем…' : t.status === 'paused' ? 'Открыть' : 'Продолжить ▶'}
                </button>
                <DeleteTournamentButton
                  tournament={t}
                  label="Удалить"
                  className="btn btn-ghost-danger btn-sm"
                  onDeleted={() => setTournaments(prev => prev.filter(item => item.id !== t.id))}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  ));
}
