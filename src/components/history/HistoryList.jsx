import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { listHistory, reopenFinishedTournament } from '../../services/tournaments.js';
import { computeTournamentResult } from '../../utils/computeStats.js';
import { buildLadderRanking } from '../../utils/ladder.js';
import { aggregateAmericanoPairStats } from '../../utils/americano.js';
import { DRAW_LABEL, computeMatchStats, getScores, getTopScorers, pluralPlayers } from '../../utils/teamMatchLog.js';
import { SPORT_CONFIG, getSportConfig, FOOTBALL } from '../../utils/sportConfig.js';
import HistoryModal from './HistoryModal.jsx';
import RecordsGrid from './RecordsGrid.jsx';
import PlayerComparison from './PlayerComparison.jsx';
import { comparisonPlayers } from '../../utils/headToHead.js';
import { computeRecords } from '../../utils/records.js';
import { getTournamentWinner } from '../../utils/tournamentWinner.js';
import DeleteTournamentButton from '../DeleteTournamentButton.jsx';
import ConfirmDeleteModal from '../ConfirmDeleteModal.jsx';
import PageHead from '../PageHead.jsx';
import Select from '../ui/Select.jsx';
import { PlayerLink, playerPath } from './PlayerPage.jsx';
import { getSportTheme } from '../../utils/sportTheme.js';

const FORMAT_LABEL = { playoff: '🏆 Плей-офф', group: '📊 Групповой', 'group+playoff': '📊→🏆 Группы+ПО', league: '🏅 Лига' };
const MONTH_NAMES = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
const PAGE_SIZE = 10;

// Recomputes from the raw match data instead of trusting `entry.stats`, which
// is only a cache written once when the tournament finished — it can be
// stale (e.g. it predates a fix to the win/draw/loss counting logic) while
// the underlying groups/rounds are always accurate. Falls back to the cached
// snapshot for legacy entries migrated without raw match data.
function statsFor(entry) {
  if (entry.groups || entry.rounds) return computeTournamentResult(entry).stats;
  return entry.stats || {};
}

function playerCountFor(entry) {
  return entry.players?.length ?? Object.values(entry.stats || {}).filter(Boolean).length;
}

function aggregateStats(history) {
  const allStats = {};
  history.forEach(entry => {
    Object.entries(statsFor(entry)).forEach(([player, s]) => {
      // Firebase stores objects keyed by small-integer-like strings (e.g. a
      // player literally named "1") as sparse arrays, so entry 0 can be null.
      if (!s) return;
      if (!allStats[player]) allStats[player] = { wins: 0, draws: 0, losses: 0, played: 0, tournaments: 0, trophies: 0, goalsFor: 0, goalsAgainst: 0, championships: [] };
      allStats[player].wins += s.wins || 0;
      allStats[player].draws += s.draws || 0;
      allStats[player].losses += s.losses ?? (s.played || 0) - (s.wins || 0);
      allStats[player].played += s.played || 0;
      allStats[player].tournaments++;
      allStats[player].goalsFor += s.goalsFor || 0;
      allStats[player].goalsAgainst += s.goalsAgainst || 0;
      if (entry.winner === player) {
        const participantMeta = entry.participantMeta || entry.playerMeta || {};
        allStats[player].trophies++;
        allStats[player].championships.push({
          tournament: entry.name || 'Турнир',
          club: participantMeta[player]?.club || 'Команда не указана',
        });
      }
    });
  });
  return Object.entries(allStats).sort((a, b) => b[1].trophies - a[1].trophies || b[1].wins - a[1].wins);
}

function aggregateLadderStats(history) {
  const allStats = {};
  history.forEach(entry => {
    buildLadderRanking(entry).forEach(row => {
      if (!allStats[row.name]) allStats[row.name] = { tournaments: 0, gold: 0, silver: 0, bronze: 0, bestRound: 0, totalReps: 0 };
      const s = allStats[row.name];
      s.tournaments++;
      if (row.rank === 1) s.gold++;
      else if (row.rank === 2) s.silver++;
      else if (row.rank === 3) s.bronze++;
      const survivedRounds = row.eliminatedRound != null ? row.eliminatedRound - 1 : (entry.round || 1);
      if (survivedRounds > s.bestRound) s.bestRound = survivedRounds;
      s.totalReps += row.totalReps || 0;
    });
  });
  return Object.entries(allStats).sort((a, b) => b[1].gold - a[1].gold || b[1].bestRound - a[1].bestRound);
}

// Очки по футбольному стандарту: победа 3, ничья 1, поражение 0.
const matchPoints = s => s.wins * 3 + s.draws;
const goalsPerMatch = s => s.played > 0 ? s.goals / s.played : 0;

// Зачёт пересчитывается из сырых матчей.
function aggregateTeamMatchStats(history) {
  const allStats = {};
  history.forEach(entry => {
    computeMatchStats(entry).forEach(row => {
      if (!allStats[row.name]) {
        allStats[row.name] = {
          played: 0, goals: 0, assists: 0, wins: 0, draws: 0, losses: 0,
        };
      }
      const s = allStats[row.name];
      s.played++;
      s.goals += row.goals;
      s.assists += row.assists;
      if (row.result === 'win') s.wins++;
      else if (row.result === 'loss') s.losses++;
      else s.draws++;
    });
  });
  return Object.entries(allStats).sort(([nameA, a], [nameB, b]) =>
    matchPoints(b) - matchPoints(a)
    || b.goals - a.goals || b.assists - a.assists || a.played - b.played
    || nameA.localeCompare(nameB, 'ru'));
}

// Столбцы таблицы реального футбола. Клик по заголовку сортирует по нему,
// повторный клик меняет направление.
const TEAM_STATS_COLUMNS = [
  { key: 'name', label: 'Игрок' },
  { key: 'points', label: 'Очки', title: 'Очки: победа 3, ничья 1', value: matchPoints },
  { key: 'played', label: 'Матчей', value: s => s.played },
  { key: 'wins', label: '✅', title: 'Победы', value: s => s.wins },
  { key: 'draws', label: '🤝', title: 'Ничьи', value: s => s.draws },
  { key: 'losses', label: '❌', title: 'Поражения', value: s => s.losses },
  { key: 'gpm', label: 'Голов за матч', title: 'Личные голы / все сыгранные матчи', value: goalsPerMatch },
  { key: 'goals', label: '⚽', title: 'Голы', value: s => s.goals },
  { key: 'assists', label: 'Пасы', title: 'Голевые пасы', value: s => s.assists },
  { key: 'contrib', label: 'Г+П', title: 'Голы + пасы', value: s => s.goals + s.assists },
];
const DEFAULT_TEAM_SORT = { key: 'points', dir: 'desc' };

// Ничьи остаются в обычном порядке зачёта: stats уже так отсортированы,
// а Array.prototype.sort стабильный.
function sortTeamStats(stats, sort) {
  const sign = sort.dir === 'asc' ? 1 : -1;
  if (sort.key === 'name') return [...stats].sort(([a], [b]) => sign * a.localeCompare(b, 'ru'));
  const col = TEAM_STATS_COLUMNS.find(c => c.key === sort.key);
  return col ? [...stats].sort(([, a], [, b]) => sign * (col.value(a) - col.value(b))) : stats;
}

function metaLabel(entry, cfg) {
  if (cfg.engine === 'turnik-ladder') return `${cfg.icon} Турник`;
  if (cfg.engine === 'americano') return `${cfg.icon} ${entry.format === 'league' ? 'Лига · дома и в гостях' : 'Американо'}`;
  if (cfg.engine === 'team-match-log') {
    const [s1, s2] = getScores(entry);
    return `${cfg.icon} ${s1} : ${s2}`;
  }
  return FORMAT_LABEL[entry.format] || '🏆 Плей-офф';
}

// Старые (мигрированные) записи не всегда содержат `finishedAt` — тогда
// разбираем `date` (ДД.ММ.ГГГГ), а если и его нет — числовой префикс id
// (старые id были просто таймстемпом, см. sortKey в services/tournaments.js).
function getFinishDate(entry) {
  if (entry.finishedAt) return new Date(entry.finishedAt);
  if (entry.date) {
    const [d, m, y] = entry.date.split('.').map(Number);
    if (d && m && y) return new Date(y, m - 1, d);
  }
  const numericId = parseInt(entry.id, 10);
  if (!Number.isNaN(numericId)) return new Date(numericId);
  return null;
}

function monthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function buildPeriodOptions(history) {
  const years = new Set();
  const months = new Set();
  history.forEach(entry => {
    const d = getFinishDate(entry);
    if (!d) return;
    years.add(d.getFullYear());
    months.add(monthKey(d));
  });
  return {
    years: [...years].sort((a, b) => b - a),
    months: [...months].sort((a, b) => b.localeCompare(a)),
  };
}

function monthLabel(key) {
  const [y, m] = key.split('-').map(Number);
  return `${MONTH_NAMES[m - 1]} ${y}`;
}

function matchesPeriod(entry, period) {
  if (period === 'all') return true;
  const d = getFinishDate(entry);
  if (!d) return false;
  if (period.startsWith('year:')) return String(d.getFullYear()) === period.slice(5);
  if (period.startsWith('month:')) return monthKey(d) === period.slice(6);
  return true;
}

export default function HistoryList() {
  const [history, setHistory] = useState([]);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [openEntry, setOpenEntry] = useState(null);
  const [reopenEntry, setReopenEntry] = useState(null);
  const [page, setPage] = useState(1);
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const sportFilter = SPORT_CONFIG[params.get('sport')] ? params.get('sport') : FOOTBALL;
  const setSportFilter = sport => setParams({ sport }, { replace: true });
  const [period, setPeriod] = useState('all');
  const [playerCount, setPlayerCount] = useState('all');
  const [teamSort, setTeamSort] = useState(DEFAULT_TEAM_SORT);
  function toggleTeamSort(key) {
    setTeamSort(prev => prev.key === key
      ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
      : { key, dir: key === 'name' ? 'asc' : 'desc' });
  }

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    listHistory()
      .then(setHistory)
      .catch(err => setError(`Не удалось загрузить историю: ${err.message}`))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [history.length, sportFilter, period, playerCount]);
  useEffect(() => { setPeriod('all'); setPlayerCount('all'); }, [sportFilter]);

  async function handleReopen(entry) {
    setReopenEntry(null);
    await reopenFinishedTournament(entry);
    load();
  }

  if (loading) return <div className="skeleton" style={{ height: 420 }} aria-label="Загрузка истории…" />;
  if (error) {
    return (
      <div className="card">
        <div className="form-error" role="alert" style={{ marginTop: 0, marginBottom: 12 }}>⚠️ {error}</div>
        <button className="btn btn-secondary" onClick={load}>Повторить</button>
      </div>
    );
  }
  if (!history.length) {
    return <div className="card vo-empty"><div className="vo-empty-icon" aria-hidden="true">🏆</div><div className="vo-empty-title">Пока пусто</div><div className="vo-empty-text">Здесь появятся завершённые турниры и статистика игроков.</div></div>;
  }

  const cfg = getSportConfig(sportFilter);
  const isTurnik = cfg.engine === 'turnik-ladder';
  const isAmericano = cfg.engine === 'americano';
  const isTeamMatchLog = cfg.engine === 'team-match-log';
  const sportHistory = history.filter(entry => (entry.sport || FOOTBALL) === sportFilter);
  const playerCounts = [...new Set(sportHistory.map(playerCountFor))].filter(count => count > 0).sort((a, b) => a - b);
  const { years, months } = buildPeriodOptions(sportHistory);
  const periodHistory = sportHistory.filter(entry => matchesPeriod(entry, period)
    && (sportFilter !== FOOTBALL || playerCount === 'all' || playerCountFor(entry) === Number(playerCount)));
  const sortedStats = isTurnik ? aggregateLadderStats(periodHistory)
    : isAmericano ? aggregateAmericanoPairStats(periodHistory)
    : isTeamMatchLog ? aggregateTeamMatchStats(periodHistory)
    : aggregateStats(periodHistory);
  const records = computeRecords(periodHistory, cfg);
  const teamMatchStats = isTeamMatchLog ? sortedStats.map(([, stats]) => stats) : [];
  const topScorers = new Set(getTopScorers(teamMatchStats));
  const topAssists = teamMatchStats.reduce((max, stats) => Math.max(max, stats.assists), 0);
  const listDesc = periodHistory; // already sorted newest-first by listHistory()
  const totalPages = Math.max(1, Math.ceil(listDesc.length / PAGE_SIZE));
  const pageItems = listDesc.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const periodOptions = [
    { value: 'all', label: 'Всё время' },
    ...(years.length ? [{ group: 'Год', options: years.map(y => ({ value: `year:${y}`, label: String(y) })) }] : []),
    ...(months.length ? [{ group: 'Месяц', options: months.map(m => ({ value: `month:${m}`, label: monthLabel(m) })) }] : []),
  ];
  const playerCountOptions = [
    { value: 'all', label: 'Любое количество игроков' },
    ...playerCounts.map(count => ({ value: String(count), label: pluralPlayers(count) })),
  ];
  const nameCell = name => <PlayerLink name={name} sport={sportFilter} />;
  // Вся строка ведёт на страницу игрока; клик по самой ссылке обрабатывает она.
  const rowLink = name => ({
    className: 'row-link',
    tabIndex: 0,
    title: `Матчи игрока ${name}`,
    onClick: event => { if (!event.target.closest('a, button')) navigate(playerPath(name, sportFilter)); },
    onKeyDown: event => { if (event.key === 'Enter' && event.target === event.currentTarget) navigate(playerPath(name, sportFilter)); },
  });
  const knownPlayers = new Set([
    ...comparisonPlayers(periodHistory),
    ...(isAmericano ? sortedStats.flatMap(s => s.members) : sortedStats.map(([name]) => name)),
  ]);

  return (
    <>
    <PageHead
      accent={getSportTheme(sportFilter).accent}
      icon="📊"
      eyebrow="Архив"
      title="История и статистика"
      sub={`${history.length} завершённых · рекорды, таблицы и сравнение игроков`}
    />
    <div className="card" id="history-section">

      <div className="history-sports" role="group" aria-label="Вид спорта">
        {Object.values(SPORT_CONFIG).map(sc => (
          <button
            key={sc.sport}
            type="button"
            className={'format-btn' + (sportFilter === sc.sport ? ' active' : '')}
            aria-pressed={sportFilter === sc.sport}
            onClick={() => setSportFilter(sc.sport)}
          >
            {sc.icon} {sc.label}
          </button>
        ))}
      </div>

      <div className="history-filters">
        {sportFilter === FOOTBALL && (
          <Select ariaLabel="Количество игроков" value={playerCount} onChange={setPlayerCount} options={playerCountOptions} />
        )}
        {(years.length > 0 || months.length > 0) && (
          <Select ariaLabel="Период" value={period} onChange={setPeriod} options={periodOptions} />
        )}
      </div>

      {!periodHistory.length ? (
        <div className="vo-empty"><div className="vo-empty-icon" aria-hidden="true">🔎</div><div className="vo-empty-text">Нет завершённых турниров по выбранным фильтрам.</div></div>
      ) : (
        <>
          {!isTurnik && <p className="history-table-hint">Нажмите на строку игрока, чтобы открыть его матчи и чемпионства.</p>}

          {isTurnik && sortedStats.length > 0 && (
            <div className="table-scroll">
            <table className="stats-table">
              <thead>
                <tr>
                  <th>Игрок</th><th>Турниров</th><th>🥇</th><th>🥈</th><th>🥉</th><th>Лучший результат</th><th>Всего подтягиваний</th>
                </tr>
              </thead>
              <tbody>
                {sortedStats.map(([name, s], i) => (
                  <tr key={name}>
                    <td>{i === 0 && s.gold > 0 ? '👑 ' : ''}{name}</td>
                    <td>{s.tournaments}</td>
                    <td className="td-gold">{s.gold}</td>
                    <td>{s.silver}</td>
                    <td>{s.bronze}</td>
                    <td>{s.bestRound}</td>
                    <td>{s.totalReps}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          )}

          {isAmericano && sortedStats.length > 0 && (
            <div className="table-scroll">
            <table className="stats-table">
              <thead>
                <tr>
                  <th>Пара</th><th>Матчей</th><th>✅</th>{cfg.hasDraws && <th>🤝</th>}<th>❌</th><th>{cfg.diffLabel}</th><th>±</th>
                </tr>
              </thead>
              <tbody>
                {sortedStats.map(s => {
                  const diff = s.pf - s.pa;
                  return (
                    <tr key={s.members.join('&')}>
                      <td>{s.members.map((member, i) => <React.Fragment key={member}>{i > 0 && ' / '}{nameCell(member)}</React.Fragment>)}</td>
                      <td>{s.played}</td>
                      <td className="td-green">{s.w}</td>
                      {cfg.hasDraws && <td>{s.d}</td>}
                      <td className="td-red">{s.l}</td>
                      <td>{s.pf}:{s.pa}</td>
                      <td className={diff > 0 ? 'td-green' : diff < 0 ? 'td-red' : ''}>{diff > 0 ? '+' : ''}{diff}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          )}

          {isTeamMatchLog && sortedStats.length > 0 && (
            <div className="table-scroll">
            <table className="stats-table" aria-label="Личные результаты">
              <thead>
                <tr>
                  {TEAM_STATS_COLUMNS.map(col => {
                    const active = teamSort.key === col.key;
                    return (
                      <th key={col.key} title={col.title} aria-sort={active ? (teamSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                        <button type="button" className={'th-sort' + (active ? ' active' : '')} onClick={() => toggleTeamSort(col.key)}>
                          {col.label}{active ? (teamSort.dir === 'asc' ? ' ▲' : ' ▼') : ''}
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {sortTeamStats(sortedStats, teamSort).map(([name, s]) => (
                  <tr key={name} {...rowLink(name)}>
                    <td>
                      {topScorers.has(s) ? '👟 ' : ''}
                      {topAssists > 0 && s.assists === topAssists ? '🅰️ ' : ''}
                      {nameCell(name)}
                    </td>
                    <td className="td-gold"><b>{matchPoints(s)}</b></td>
                    <td>{s.played}</td>
                    <td className="td-green">{s.wins}</td>
                    <td>{s.draws}</td>
                    <td className="td-red">{s.losses}</td>
                    <td className="td-gold"><b>{goalsPerMatch(s).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b></td>
                    <td className="td-green">{s.goals}</td>
                    <td>{s.assists}</td>
                    <td className="td-green">{s.goals + s.assists}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          )}

          {!isTurnik && !isAmericano && !isTeamMatchLog && sortedStats.length > 0 && (
            <div className="table-scroll">
            <table className="stats-table">
              <thead>
                <tr>
                  <th>Игрок</th><th>🏆</th><th>Игр</th><th>✅</th>
                  {cfg.hasDraws && <th>🤝</th>}
                  <th>❌</th><th>{cfg.diffLabel}</th><th>🚫</th><th>±</th>
                </tr>
              </thead>
              <tbody>
                {sortedStats.map(([name, s], i) => {
                  const isChamp = i === 0 && s.trophies > 0;
                  const diff = s.goalsFor - s.goalsAgainst;
                  const championshipsTooltip = s.championships.length
                    ? `Чемпионские команды:\n${s.championships.map(({ club, tournament }) => `${club} — ${tournament}`).join('\n')}`
                    : undefined;
                  return (
                    <tr key={name} {...rowLink(name)}>
                      <td>{isChamp ? '👑 ' : ''}{nameCell(name)}</td>
                      <td className="td-gold" title={championshipsTooltip}>{s.trophies}</td>
                      <td>{s.played}</td>
                      <td className="td-green">{s.wins}</td>
                      {cfg.hasDraws && <td>{s.draws}</td>}
                      <td className="td-red">{s.losses}</td>
                      <td>{s.goalsFor}</td>
                      <td>{s.goalsAgainst}</td>
                      <td className={diff > 0 ? 'td-green' : diff < 0 ? 'td-red' : ''}>{diff > 0 ? '+' : ''}{diff}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          )}
        </>
      )}
    </div>

    {periodHistory.length > 0 && records.length > 0 && (
      <HistorySection icon="🏅" title="Рекорды" hint={`${records.length} рекордов`}>
        <RecordsGrid records={records} sport={sportFilter} players={knownPlayers} />
      </HistorySection>
    )}

    {sportFilter === FOOTBALL && (
      <HistorySection icon="⚔️" title="Личные встречи" hint="Сравнение двух игроков">
        <PlayerComparison history={periodHistory} availableHistory={sportHistory} sport={sportFilter} />
      </HistorySection>
    )}

    {periodHistory.length > 0 && (
      <HistorySection icon="🗂️" title={isTeamMatchLog ? 'Сыгранные матчи' : 'Завершённые турниры'} hint={`Всего: ${periodHistory.length}`}>
        <div className="history-list">
          {pageItems.map(entry => {
            const winner = getTournamentWinner(entry);
            return (
              <div className="history-item" key={entry.id}>
                <div>
                  <div className="history-item-name">{entry.name || 'Турнир'}</div>
                  <div className="history-item-meta">
                    {entry.date} · {(entry.players || []).length} {cfg.unitNoun} · {metaLabel(entry, cfg)}
                  </div>
                </div>
                <div className="history-item-actions">
                  <div className="history-item-winner">{winner ? `${winner === DRAW_LABEL ? '🤝' : '🏆'} ${winner}` : '—'}</div>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOpenEntry(entry)}>{isTeamMatchLog ? '📊 Матч' : '📊 Сетка'}</button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setReopenEntry(entry)}>↩️ Вернуть</button>
                  <DeleteTournamentButton tournament={entry} label="Удалить" className="btn btn-ghost-danger btn-sm" onDeleted={() => {
                    setHistory(prev => prev.filter(item => item.id !== entry.id));
                    setOpenEntry(prev => prev?.id === entry.id ? null : prev);
                  }} />
                </div>
              </div>
            );
          })}
        </div>

        {totalPages > 1 && (
          <div className="history-pagination">
            <button className="btn btn-reset btn-sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>← Назад</button>
            <span>Страница {page} из {totalPages}</span>
            <button className="btn btn-reset btn-sm" disabled={page === totalPages} onClick={() => setPage(p => p + 1)}>Вперёд →</button>
          </div>
        )}
      </HistorySection>
    )}

    {openEntry && <HistoryModal entry={openEntry} onClose={() => setOpenEntry(null)} />}
    {reopenEntry && (
      <ConfirmDeleteModal
        tone="primary"
        title={`Вернуть «${reopenEntry.name || 'Турнир'}» в работу?`}
        description="Пометка «завершён» будет снята — можно будет исправить любой матч."
        confirmLabel="Вернуть"
        onConfirm={() => handleReopen(reopenEntry)}
        onClose={() => setReopenEntry(null)}
      />
    )}
    </>
  );
}

// Раскрывающаяся стеклянная карточка — как «Управление турниром».
function HistorySection({ icon, title, hint, children }) {
  return (
    <details className="manage-panel gl-card history-section">
      <summary>
        <span className="gl-ico" aria-hidden="true">{icon}</span>
        <span className="manage-panel-title">{title}</span>
        {hint && <span className="manage-panel-hint">{hint}</span>}
      </summary>
      <div className="manage-panel-body">{children}</div>
    </details>
  );
}
