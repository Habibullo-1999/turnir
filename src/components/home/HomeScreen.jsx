import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { listAll } from '../../services/tournaments.js';
import { useTournament } from '../../context/TournamentContext.jsx';
import { SPORT_CONFIG, getSportConfig, FOOTBALL } from '../../utils/sportConfig.js';
import { getTournamentWinner } from '../../utils/tournamentWinner.js';
import { DRAW_LABEL, getScores, hasTeams } from '../../utils/teamMatchLog.js';
import { SPORT_THEME, iconClass } from '../../utils/sportTheme.js';
import { plural, timeAgo } from '../../utils/format.js';
import '../../styles/home.css';

const FORMAT_LABEL = { playoff: 'Плей-офф', group: 'Группы', 'group+playoff': 'Группы + плей-офф', league: 'Лига' };
const MAX_CONTINUE = 4;
const MAX_CHAMPIONS = 5;

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Доброй ночи';
  if (h < 12) return 'Доброе утро';
  if (h < 18) return 'Добрый день';
  return 'Добрый вечер';
}

function sportOf(t) {
  return t.sport || FOOTBALL;
}

function safeWinner(t) {
  try {
    const winner = getTournamentWinner(t);
    // Ничья в «реальном футболе» — не чемпион.
    return winner && winner !== DRAW_LABEL ? winner : null;
  } catch { return null; }
}

function finishedAt(t) {
  return t.finishedAt || t.updatedAt || t.createdAt || 0;
}

function describe(t) {
  const cfg = getSportConfig(t.sport);
  const count = (t.players || []).length;
  let label;
  if (cfg.engine === 'turnik-ladder') label = `Раунд ${t.round || 1}`;
  else if (cfg.engine === 'americano') label = t.format === 'league' ? 'Лига' : 'Американо';
  else if (cfg.engine === 'team-match-log') {
    if (hasTeams(t)) {
      const [a, b] = getScores(t);
      return `Счёт ${a} : ${b} · ${count} ${cfg.unitNoun}`;
    }
    label = 'Команды не разделены';
  } else label = FORMAT_LABEL[t.format] || 'Турнир';
  return `${label} · ${count} ${cfg.unitNoun}`;
}

function SkeletonRow({ count, className }) {
  return Array.from({ length: count }, (_, i) => <div key={i} className={`home-skeleton ${className}`} aria-hidden="true" />);
}

export default function HomeScreen({ onSelectSport, onOpenTournament }) {
  const { openTournament } = useTournament();
  const [tournaments, setTournaments] = useState(null);
  const [error, setError] = useState(null);
  const [openingId, setOpeningId] = useState(null);

  const load = useCallback(() => {
    setError(null);
    setTournaments(null);
    listAll()
      .then(setTournaments)
      .catch(err => { setError(err.message); setTournaments([]); });
  }, []);

  useEffect(() => { load(); }, [load]);

  const loading = tournaments === null;

  const { active, paused, champions, stats, perSport } = useMemo(() => {
    const list = tournaments || [];
    const unfinishedList = list
      .filter(t => t.status === 'active' || t.status === 'paused')
      .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
    const activeList = unfinishedList.filter(t => t.status === 'active');
    const finished = list
      .filter(t => t.status === 'finished')
      .sort((a, b) => finishedAt(b) - finishedAt(a));
    const championList = finished
      .map(t => ({ t, winner: safeWinner(t) }))
      .filter(x => x.winner)
      .slice(0, MAX_CHAMPIONS);

    const players = new Set();
    list.forEach(t => (t.players || []).forEach(p => { if (typeof p === 'string' && p.trim()) players.add(p.trim()); }));

    const bySport = {};
    [...unfinishedList, ...finished].forEach(t => {
      const key = sportOf(t);
      bySport[key] ||= { active: 0, paused: 0, lastChampion: null };
      if (t.status === 'active') bySport[key].active += 1;
      else if (t.status === 'paused') bySport[key].paused += 1;
      else if (!bySport[key].lastChampion) bySport[key].lastChampion = safeWinner(t);
    });

    return {
      active: activeList,
      paused: unfinishedList.filter(t => t.status === 'paused'),
      champions: championList,
      stats: { active: activeList.length, finished: finished.length, players: players.size },
      perSport: bySport,
    };
  }, [tournaments]);

  async function handleContinue(t) {
    if (openingId) return;
    setOpeningId(t.id);
    try {
      await openTournament(t.id);
      onOpenTournament();
    } catch (err) {
      setError(err.message);
    } finally {
      setOpeningId(null);
    }
  }

  function renderCard(t) {
    const cfg = getSportConfig(t.sport);
    const accent = SPORT_THEME[sportOf(t)]?.accent || 'var(--green)';
    const opening = openingId === t.id;
    const updated = timeAgo(t.updatedAt || t.createdAt);
    return (
      <button
        key={t.id}
        type="button"
        className="home-continue-card"
        style={{ '--accent': accent }}
        onClick={() => handleContinue(t)}
        disabled={Boolean(openingId)}
        aria-busy={opening}
      >
        <span className={iconClass('home-continue-icon', cfg.icon)} aria-hidden="true">{cfg.icon}</span>
        <span className="home-continue-body">
          <span className="home-continue-name">{t.name || 'Без названия'}</span>
          <span className="home-continue-meta">{describe(t)}</span>
          {updated && <span className="home-continue-time">Обновлён {updated}</span>}
        </span>
        <span className="home-continue-cta">{opening ? 'Открываем…' : t.status === 'paused' ? 'Открыть' : 'Продолжить ▶'}</span>
      </button>
    );
  }

  return (
    <div className="home">
      <section className="home-hero" aria-labelledby="home-title">
        <div className="home-hero-glow" aria-hidden="true" />
        <p className="home-eyebrow">{greeting()} 👋</p>
        <h2 id="home-title" className="home-title">Во что играем <span>сегодня?</span></h2>
        <p className="home-lead">Выберите вид спорта, чтобы создать турнир, или продолжите начатый.</p>
        <ul className="home-stats" aria-label="Статистика">
          {loading ? <SkeletonRow count={3} className="home-stat-skeleton" /> : (
            <>
              <li className="home-stat">
                <strong>{stats.active}</strong>
                <span>{plural(stats.active, 'идёт сейчас', 'идут сейчас', 'идут сейчас')}</span>
              </li>
              <li className="home-stat">
                <strong>{stats.finished}</strong>
                <span>{plural(stats.finished, 'турнир сыгран', 'турнира сыграно', 'турниров сыграно')}</span>
              </li>
              <li className="home-stat">
                <strong>{stats.players}</strong>
                <span>{plural(stats.players, 'игрок', 'игрока', 'игроков')}</span>
              </li>
            </>
          )}
        </ul>
      </section>

      {error && (
        <div className="home-error" role="alert">
          <span>⚠️ Не удалось загрузить турниры: {error}</span>
          <button type="button" className="pause-btn" onClick={load}>Повторить</button>
        </div>
      )}

      {(loading || active.length > 0) && (
        <section className="home-section" aria-labelledby="home-continue">
          <div className="home-section-head">
            <h3 id="home-continue" className="home-section-title"><span className="home-live-dot" aria-hidden="true" />Продолжить</h3>
            {active.length > MAX_CONTINUE && <Link to="/tournaments" className="home-section-link">Все {active.length} →</Link>}
          </div>
          <div className="home-continue-grid">
            {loading ? <SkeletonRow count={2} className="home-continue-skeleton" /> : active.slice(0, MAX_CONTINUE).map(renderCard)}
          </div>
        </section>
      )}

      {paused.length > 0 && (
        <section className="home-section" aria-labelledby="home-paused">
          <div className="home-section-head">
            <h3 id="home-paused" className="home-section-title">На паузе</h3>
            {paused.length > MAX_CONTINUE && <Link to="/tournaments" className="home-section-link">Все {paused.length} →</Link>}
          </div>
          <div className="home-continue-grid">
            {paused.slice(0, MAX_CONTINUE).map(renderCard)}
          </div>
        </section>
      )}

      <section className="home-section" aria-labelledby="home-new">
        <div className="home-section-head">
          <h3 id="home-new" className="home-section-title">Новый турнир</h3>
        </div>
        <div className="home-sport-grid">
          {Object.values(SPORT_CONFIG).map((cfg, index) => {
            const theme = SPORT_THEME[cfg.sport] || { accent: 'var(--green)', hint: '' };
            const info = perSport[cfg.sport];
            return (
              <button
                key={cfg.sport}
                type="button"
                className="home-sport-card"
                style={{ '--accent': theme.accent, '--delay': `${index * 60}ms` }}
                onClick={() => onSelectSport(cfg.sport)}
              >
                <span className={iconClass('home-sport-icon', cfg.icon)} aria-hidden="true">{cfg.icon}</span>
                <span className="home-sport-label">{cfg.label}</span>
                <span className="home-sport-hint">{theme.hint}</span>
                <span className="home-sport-foot">
                  {info?.active ? (
                    <span className="home-sport-badge">● {info.active} {plural(info.active, 'идёт', 'идут', 'идут')}</span>
                  ) : info?.paused ? (
                    <span className="home-sport-champ">⏸ {info.paused} на паузе</span>
                  ) : info?.lastChampion ? (
                    <span className="home-sport-champ" title="Последний победитель">🏆 {info.lastChampion}</span>
                  ) : (
                    <span className="home-sport-champ">Ещё не играли</span>
                  )}
                  <span className="home-sport-arrow" aria-hidden="true">→</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {champions.length > 0 && (
        <section className="home-section" aria-labelledby="home-champions">
          <div className="home-section-head">
            <h3 id="home-champions" className="home-section-title">Недавние чемпионы</h3>
            <Link to="/history" className="home-section-link">Вся история →</Link>
          </div>
          <ol className="home-champions">
            {champions.map(({ t, winner }, i) => {
              const cfg = getSportConfig(t.sport);
              const ts = finishedAt(t);
              return (
                <li key={t.id} className={'home-champion' + (i === 0 ? ' latest' : '')}>
                  <span className="home-champion-medal" aria-hidden="true">{i === 0 ? '🏆' : cfg.icon}</span>
                  <span className="home-champion-body">
                    <span className="home-champion-name">{winner}</span>
                    <span className="home-champion-meta">{t.name || 'Турнир'}{ts ? ` · ${timeAgo(ts)}` : ''}</span>
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </div>
  );
}
