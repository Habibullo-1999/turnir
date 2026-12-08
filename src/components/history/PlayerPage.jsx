import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { listHistory } from '../../services/tournaments.js';
import { FOOTBALL, SPORT_CONFIG, getSportConfig } from '../../utils/sportConfig.js';
import { getSportTheme } from '../../utils/sportTheme.js';
import { championshipsByClub, playerChampionships, playerMatches, playerSummary } from '../../utils/playerMatches.js';
import { Crest } from '../tournament/MatchCard.jsx';
import { sideColor } from '../../utils/clubColors.js';
import PageHead from '../PageHead.jsx';
import Select from '../ui/Select.jsx';
import HistoryModal from './HistoryModal.jsx';

const RESULT_TABS = [
  { id: 'win', label: 'Победы' },
  { id: 'draw', label: 'Ничьи' },
  { id: 'loss', label: 'Поражения' },
  { id: 'all', label: 'Все' },
];
const RESULT_LABEL = { win: 'Победа', draw: 'Ничья', loss: 'Поражение' };
const PAGE_SIZE = 20;
const CHAMPS_PREVIEW = 6;

export function playerPath(name, sport) {
  return `/history/player/${encodeURIComponent(name)}${sport ? `?sport=${encodeURIComponent(sport)}` : ''}`;
}

// Ссылка на страницу игрока — используется в таблицах, рекордах и сравнении.
export function PlayerLink({ name, sport, className = '' }) {
  return <Link className={'player-link' + (className ? ` ${className}` : '')} to={playerPath(name, sport)}>{name}</Link>;
}

function Tile({ label, value, tone = '' }) {
  return (
    <div className={'pp-tile' + (tone ? ` ${tone}` : '') + (String(value).length > 6 ? ' long' : '')}>
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

function MatchRow({ match, name, onOpen }) {
  const [own, opp] = match.scores;
  const date = match.entry.date || '';
  const hasClubs = Boolean(match.ownClub || match.oppClub);
  // Цвета клубов — как на карточках матчей лиги.
  const style = hasClubs ? {
    '--c1': sideColor(name, match.ownClub, Boolean(match.ownClub)),
    '--c2': sideColor(match.opponent, match.oppClub, Boolean(match.oppClub)),
  } : undefined;
  return (
    <button type="button" className={`pp-match ${match.result}` + (hasClubs ? ' clubs' : '')} style={style} onClick={onOpen}>
      <span className="pp-match-badge">{RESULT_LABEL[match.result]}</span>
      <div className="pp-match-board">
        <div className="pp-match-side own">
          {match.ownClub && <Crest name={name} meta={match.ownClub} showClub small />}
          <span className="pp-match-text">
            <span className="pp-match-name">{name}</span>
            {match.ownClub && <small className="pp-match-club">{match.ownClub.club}</small>}
            {match.partner && <small>{match.partner}</small>}
          </span>
        </div>
        <div className="pp-match-score">
          <span className={own > opp ? 'win' : own === opp ? 'even' : ''}>{own}</span>
          <i>:</i>
          <span className={opp > own ? 'win' : own === opp ? 'even' : ''}>{opp}</span>
        </div>
        <div className="pp-match-side opp">
          <span className="pp-match-text">
            <span className="pp-match-name">{match.opponent}</span>
            {match.oppClub && <small className="pp-match-club">{match.oppClub.club}</small>}
          </span>
          {match.oppClub && <Crest name={match.opponent} meta={match.oppClub} showClub small />}
        </div>
      </div>
      <div className="pp-match-meta">
        <span>{match.entry.name || 'Турнир'}</span>
        <span>{[match.stage, date].filter(Boolean).join(' · ')}</span>
        {match.penaltyScores && <span>пен. {match.penaltyScores.join(':')}</span>}
        {match.goals > 0 && <span>⚽ {match.goals}</span>}
        {match.assists > 0 && <span>🅰️ {match.assists}</span>}
      </div>
      <span className="pp-match-open">Открыть матч →</span>
    </button>
  );
}

// Чемпионства: сводка по клубам сверху и карточка на каждый титул.
function Championships({ items, name, showClubs, onOpen }) {
  const byClub = championshipsByClub(items);
  const [showAll, setShowAll] = useState(false);
  const [clubFilter, setClubFilter] = useState(null); // null — все клубы, '' — без клуба
  const filtered = clubFilter === null ? items : items.filter(item => (item.club?.club || '') === clubFilter);
  // Выбранный клуб показываем целиком, без «Показать все».
  const visible = showAll || clubFilter !== null ? filtered : filtered.slice(0, CHAMPS_PREVIEW);
  const toggleClub = key => { setClubFilter(prev => (prev === key ? null : key)); setShowAll(false); };
  return (
    <section className="gl-card pp-champs" aria-label="Чемпионства">
      <div className="gl-head">
        <span className="gl-ico" aria-hidden="true">🏆</span>
        <div className="gl-head-text">
          <h3 className="gl-title">Чемпионства · {items.length}</h3>
          <p className="gl-sub">С какими командами {name} выигрывал турниры</p>
        </div>
      </div>

      {showClubs && (
        <div className="pp-champ-clubs" role="group" aria-label="Фильтр по клубу">
          {byClub.length > 1 && (
            <button type="button" className={'pp-champ-club all' + (clubFilter === null ? ' active' : '')} aria-pressed={clubFilter === null} onClick={() => { setClubFilter(null); setShowAll(false); }}>
              <span>Все клубы</span>
              <b>×{items.length}</b>
            </button>
          )}
          {byClub.map(({ club, count }) => {
            const key = club?.club || '';
            const active = clubFilter === key;
            return (
              <button type="button" className={'pp-champ-club' + (active ? ' active' : '')} key={key || '—'} aria-pressed={active} onClick={() => toggleClub(key)}>
                <Crest name={club?.club || name} meta={club} showClub={Boolean(club)} tiny />
                <span>{club?.club || 'Без клуба'}</span>
                <b>×{count}</b>
              </button>
            );
          })}
        </div>
      )}

      <div className="pp-champ-list">
        {visible.map(item => (
          <button type="button" className="pp-champ" key={item.entry.id} onClick={() => onOpen(item)}>
            <span className="pp-champ-crest">
              {showClubs ? <Crest name={item.club?.club || name} meta={item.club} showClub={Boolean(item.club)} large /> : <span className="pp-champ-cup" aria-hidden="true">🏆</span>}
            </span>
            <span className="pp-champ-body">
              <span className="pp-champ-club-name">{showClubs ? (item.club?.club || 'Клуб не указан') : (item.entry.name || 'Турнир')}</span>
              <span className="pp-champ-meta">
                {[showClubs ? item.entry.name || 'Турнир' : null, item.format, item.entry.date].filter(Boolean).join(' · ')}
              </span>
              {item.partner && <span className="pp-champ-meta">в паре с {item.partner}</span>}
            </span>
            <span className="pp-champ-open">{item.focus ? 'Финал →' : 'Открыть →'}</span>
          </button>
        ))}
      </div>
      {clubFilter === null && items.length > CHAMPS_PREVIEW && (
        <button type="button" className="btn btn-secondary pp-more" onClick={() => setShowAll(v => !v)}>
          {showAll ? 'Свернуть' : `Показать все · ${items.length}`}
        </button>
      )}
    </section>
  );
}

export default function PlayerPage() {
  const { name: rawName } = useParams();
  const name = decodeURIComponent(rawName || '');
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [history, setHistory] = useState(null);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState('win');
  const [opponent, setOpponent] = useState('all');
  const [openIndex, setOpenIndex] = useState(null);
  const [openChampion, setOpenChampion] = useState(null);
  const [limit, setLimit] = useState(PAGE_SIZE);

  useEffect(() => {
    listHistory().then(setHistory).catch(err => setError(`Не удалось загрузить историю: ${err.message}`));
  }, []);
  useEffect(() => { setOpponent('all'); setLimit(PAGE_SIZE); setOpenIndex(null); }, [name, params]);
  useEffect(() => { setLimit(PAGE_SIZE); setOpenIndex(null); }, [tab, opponent]);

  const allMatches = useMemo(() => (history ? playerMatches(history, name) : []), [history, name]);
  const sports = useMemo(() => Object.values(SPORT_CONFIG).filter(cfg => allMatches.some(m => (m.entry.sport || FOOTBALL) === cfg.sport)), [allMatches]);
  const sport = params.get('sport') && sports.some(s => s.sport === params.get('sport')) ? params.get('sport') : sports[0]?.sport || FOOTBALL;
  const cfg = getSportConfig(sport);
  const sportHistory = useMemo(() => (history || []).filter(entry => (entry.sport || FOOTBALL) === sport), [history, sport]);
  const sportMatches = useMemo(() => allMatches.filter(m => (m.entry.sport || FOOTBALL) === sport), [allMatches, sport]);
  const summary = useMemo(() => playerSummary(sportHistory, name, sportMatches), [sportHistory, name, sportMatches]);
  const opponents = useMemo(() => [...new Set(sportMatches.map(m => m.opponent))].sort((a, b) => a.localeCompare(b, 'ru')), [sportMatches]);
  const filtered = sportMatches.filter(m => (tab === 'all' || m.result === tab) && (opponent === 'all' || m.opponent === opponent));
  const championships = useMemo(() => playerChampionships(sportHistory, name), [sportHistory, name]);

  if (error) return <div className="card"><div className="form-error" role="alert" style={{ marginTop: 0 }}>⚠️ {error}</div></div>;
  if (!history) return <div className="skeleton" style={{ height: 420 }} aria-label="Загрузка…" />;

  const winRate = summary.played ? Math.round(summary.wins / summary.played * 100) : 0;
  const counts = { win: summary.wins, draw: summary.draws, loss: summary.losses, all: summary.played };
  const tabs = RESULT_TABS.filter(t => t.id !== 'draw' || cfg.hasDraws || summary.draws > 0);
  const open = openIndex != null ? filtered[openIndex] : null;
  const diff = summary.goalsFor - summary.goalsAgainst;

  return (
    <div className="player-page">
      <button type="button" className="back-link" onClick={() => navigate(`/history?sport=${encodeURIComponent(sport)}`)}>← История и статистика</button>
      <PageHead
        accent={getSportTheme(sport).accent}
        icon={cfg.icon}
        eyebrow={`Игрок · ${cfg.label}`}
        title={name}
        sub={`${summary.tournaments} ${summary.tournaments === 1 ? 'турнир' : 'турниров'} · ${summary.played} матчей`}
      />

      {sports.length > 1 && (
        <div className="history-sports" role="group" aria-label="Вид спорта">
          {sports.map(sc => (
            <button key={sc.sport} type="button" className={'format-btn' + (sc.sport === sport ? ' active' : '')} aria-pressed={sc.sport === sport}
              onClick={() => setParams({ sport: sc.sport })}>
              {sc.icon} {sc.label}
            </button>
          ))}
        </div>
      )}

      {!sportMatches.length ? (
        <div className="card vo-empty">
          <div className="vo-empty-icon" aria-hidden="true">🔎</div>
          <div className="vo-empty-title">Матчей не найдено</div>
          <div className="vo-empty-text">У игрока «{name}» нет сыгранных матчей со счётом в истории.</div>
        </div>
      ) : (
        <>
          <div className="pp-tiles">
            <Tile label="Побед" value={summary.wins} tone="lime" />
            {(cfg.hasDraws || summary.draws > 0) && <Tile label="Ничьих" value={summary.draws} />}
            <Tile label="Поражений" value={summary.losses} tone="red" />
            <Tile label="Процент побед" value={`${winRate}%`} />
            <Tile label={cfg.diffLabel} value={`${summary.goalsFor}:${summary.goalsAgainst}`} tone={diff > 0 ? 'lime' : diff < 0 ? 'red' : ''} />
            {summary.trophies > 0 && <Tile label="Трофеев" value={`🏆 ${summary.trophies}`} tone="gold" />}
          </div>

          {championships.length > 0 && (
            <Championships key={`${name}:${sport}`} items={championships} name={name} showClubs={cfg.hasClub || championships.some(c => c.club)} onOpen={setOpenChampion} />
          )}

          <section className="gl-card pp-list-card">
            <div className="pp-toolbar">
              <div className="pp-tabs" role="tablist" aria-label="Результат">
                {tabs.map(t => (
                  <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={'pp-tab' + (tab === t.id ? ' active' : '')} onClick={() => setTab(t.id)}>
                    {t.label}<span>{counts[t.id]}</span>
                  </button>
                ))}
              </div>
              {opponents.length > 1 && (
                <Select
                  className="pp-opponent"
                  ariaLabel="Соперник"
                  value={opponent}
                  onChange={setOpponent}
                  options={[{ value: 'all', label: 'Все соперники' }, ...opponents.map(o => ({ value: o, label: o }))]}
                />
              )}
            </div>

            {!filtered.length ? (
              <div className="tt-empty">{tab === 'win' ? 'Побед по выбранным фильтрам нет' : 'Матчей по выбранным фильтрам нет'}</div>
            ) : (
              <div className="pp-matches">
                {filtered.slice(0, limit).map((match, index) => (
                  <MatchRow key={match.id} match={match} name={name} onOpen={() => setOpenIndex(index)} />
                ))}
              </div>
            )}
            {filtered.length > limit && (
              <button type="button" className="btn btn-secondary pp-more" onClick={() => setLimit(l => l + PAGE_SIZE)}>
                Показать ещё · {filtered.length - limit}
              </button>
            )}
          </section>
        </>
      )}

      {openChampion && (
        <HistoryModal entry={openChampion.entry} focus={openChampion.focus} onClose={() => setOpenChampion(null)} />
      )}

      {open && (
        <HistoryModal
          entry={open.entry}
          focus={open.focus}
          onClose={() => setOpenIndex(null)}
          nav={{
            label: `${RESULT_LABEL[open.result]} · ${openIndex + 1} из ${filtered.length}`,
            onPrev: openIndex > 0 ? () => setOpenIndex(i => i - 1) : null,
            onNext: openIndex < filtered.length - 1 ? () => setOpenIndex(i => i + 1) : null,
          }}
        />
      )}
    </div>
  );
}
