import React, { useEffect, useMemo, useState } from 'react';
import ParticipantRow from './ParticipantRow.jsx';
import ClubAutocomplete from './ClubAutocomplete.jsx';
import DoublesClubPicker from './DoublesClubPicker.jsx';
import FormatPicker from './FormatPicker.jsx';
import { useKnownPlayers } from '../../hooks/useKnownPlayers.js';
import { buildTournamentPayload } from '../../utils/createTournamentPayload.js';
import { useTournament } from '../../context/TournamentContext.jsx';
import { listAll } from '../../services/tournaments.js';
import { loadTeamBalanceData } from '../../services/teamBalance.js';
import { FOOTBALL, FOOTBALL_DOUBLES, getSportConfig } from '../../utils/sportConfig.js';
import { assignRandomClubs, getClubStatsByPlayer } from '../../utils/randomClubAssignment.js';
import { MIN_TEAM_LOG_PLAYERS, getPreviousRealMatch, getTeams } from '../../utils/teamMatchLog.js';

let rowIdCounter = 0;
const DOUBLES_FORMATS = [
  { fmt: 'americano', label: 'Один круг' },
  { fmt: 'league', label: '🏅 Лига · дома и в гостях' },
];
function newRow(name = '', club = null) {
  rowIdCounter += 1;
  return { id: rowIdCounter, name, club };
}

function appendClubSlots(slots, count) {
  const lastId = slots.at(-1)?.id ?? 0;
  return [...slots, ...Array.from({ length: count }, (_, index) => ({
    id: lastId + index + 1,
    club: null,
  }))];
}

function PlayerSuggestions({ title, players, added, onAdd }) {
  if (players.length === 0) return null;

  return (
    <div className="suggestions">
      <div className="suggestions-title">{title}</div>
      <div className="suggestions-list">
        {players.map(({ name, meta }) => {
          const isAdded = added.has(name);
          return (
            <button
              key={name}
              type="button"
              className={'tag' + (isAdded ? ' added' : '')}
              aria-pressed={isAdded}
              onClick={() => onAdd(name, meta)}
            >
              {isAdded ? '✓ ' : '+ '}{name}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function TournamentSetupForm({ sport, onCreated }) {
  const cfg = getSportConfig(sport);
  const supportsDoublesLeague = cfg.engine === 'americano' && cfg.doubleRoundRobinLeague;
  const { startTournament } = useTournament();
  const [name, setName] = useState('');
  const [rows, setRows] = useState(() => [newRow(), newRow()]);
  const [format, setFormat] = useState('league');
  const [clubSlots, setClubSlots] = useState([]);
  const [clubPool, setClubPool] = useState(null);
  const [tournaments, setTournaments] = useState([]);
  const [historyState, setHistoryState] = useState('loading');
  const [historyAttempt, setHistoryAttempt] = useState(0);
  const [error, setError] = useState(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    let cancelled = false;
    listAll().then(list => {
      if (!cancelled) {
        setTournaments(list);
        setHistoryState('ready');
      }
    }).catch(() => {
      if (!cancelled) setHistoryState('error');
    });
    return () => { cancelled = true; };
  }, [historyAttempt]);

  const minRows = cfg.minParticipants
    || (cfg.engine === 'team-match-log' ? MIN_TEAM_LOG_PLAYERS : cfg.engine === 'americano' ? 3 : 2);

  // Сразу открываем необходимое для выбранного режима количество полей.
  useEffect(() => {
    setRows(Array.from({ length: minRows }, () => newRow()));
    setClubSlots([]);
    setClubPool(null);
    setFormat('league');
  }, [sport]);

  const history = useMemo(() => tournaments
    .filter(tournament => tournament.status === 'finished'), [tournaments]);
  const knownPlayers = useKnownPlayers(cfg.hasClub || cfg.engine === 'americano' ? tournaments : history, sport);
  const { lastMatchPlayers, otherKnownPlayers } = useMemo(() => {
    if (cfg.engine !== 'team-match-log') {
      return { lastMatchPlayers: [], otherKnownPlayers: knownPlayers };
    }

    const lastMatch = getPreviousRealMatch(tournaments);
    const lastMatchNames = new Set(getTeams(lastMatch).flatMap(team => team.players));
    return {
      lastMatchPlayers: [...lastMatchNames].sort().map(name => ({ name, meta: null })),
      otherKnownPlayers: knownPlayers.filter(({ name }) => !lastMatchNames.has(name)),
    };
  }, [cfg.engine, knownPlayers, tournaments]);
  const participantRows = rows.filter(row => row.name.trim());
  const playerCount = participantRows.length;
  const selectedClubs = clubSlots.map(slot => slot.club).filter(Boolean);
  const canDrawClubs = historyState === 'ready' && playerCount > 0 && selectedClubs.length >= playerCount;

  useEffect(() => {
    if (!cfg.hasClub) return;
    setClubSlots(prev => prev.length < playerCount ? appendClubSlots(prev, playerCount - prev.length) : prev);
  }, [cfg.hasClub, playerCount]);

  function updateRow(id, patch) {
    setRows(prev => prev.map(r => (r.id === id ? { ...r, ...patch } : r)));
  }

  function addRow(name = '', club = null) {
    setRows(prev => [...prev, newRow(name, club)]);
  }

  function removeRow(id) {
    setRows(prev => prev.filter(r => r.id !== id));
  }

  // Повторное нажатие на подсказку убирает игрока из списка.
  function addKnownPlayer(playerName, club) {
    setRows(prev => {
      if (prev.some(row => row.name.trim() === playerName)) {
        const next = prev.map(row => row.name.trim() === playerName ? { ...row, name: '', club: null } : row);
        const filled = next.filter(row => row.name.trim());
        const empty = next.filter(row => !row.name.trim());
        return [...filled, ...empty.slice(0, Math.max(1, minRows - filled.length))];
      }
      const emptyRowIndex = prev.findIndex(row => !row.name.trim());
      if (emptyRowIndex < 0) return [...prev, newRow(playerName, club)];
      return prev.map((row, index) => index === emptyRowIndex ? { ...row, name: playerName, club } : row);
    });
  }

  function distributeRandomClubs() {
    if (!canDrawClubs) return;
    const clubStats = getClubStatsByPlayer(tournaments, sport, FOOTBALL);
    const clubsByRowId = assignRandomClubs(participantRows, selectedClubs, clubStats);

    if (!clubsByRowId) {
      setError('Невозможно распределить выбранные клубы без повторения команд из последнего турнира. Измените набор клубов.');
      return;
    }

    setError(null);
    setRows(prev => prev.map(row => clubsByRowId.has(row.id) ? { ...row, club: clubsByRowId.get(row.id) } : row));
  }

  async function handleCreate() {
    setError(null);
    setCreating(true);
    try {
      const balance = cfg.engine === 'team-match-log' ? await loadTeamBalanceData() : null;
      const payload = buildTournamentPayload({
        name,
        participants: rows.map(r => ({ name: r.name, club: r.club })),
        format,
        sport,
        ...(balance ? {
          previousMatch: getPreviousRealMatch(balance.tournaments),
          ratings: balance.ratings,
          stamina: balance.stamina,
        } : {}),
        ...(sport === FOOTBALL_DOUBLES ? { clubPool } : {}),
      });
      await startTournament(payload);
      onCreated();
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  }


  const isMatch = cfg.engine === 'team-match-log';
  const addedNames = new Set(participantRows.map(row => row.name.trim()));
  const duplicates = participantRows
    .map(row => row.name.trim())
    .filter((n, i, all) => all.indexOf(n) !== i);
  const missing = Math.max(0, minRows - playerCount);
  const hasFormat = cfg.engine === 'bracket-group' || supportsDoublesLeague;
  let step = 0;
  const stepNo = () => { step += 1; return step; };

  let rulesHint = null;
  if (cfg.engine === 'bracket-group' && (format === 'playoff' || format === 'group+playoff')) rulesHint = 'Если участников не хватает до полной сетки, лучший проигравший займёт место BYE.';
  if (cfg.engine === 'americano') rulesHint = `Пары формируются случайно и меняются каждый раунд.${cfg.allowUnevenTeams === false ? ' Лишние игроки отдыхают: каждый матч строго 2×2.' : ''}`;
  if (isMatch) rulesHint = 'Команды подбираются по прошлым матчам и выносливости; по возможности в каждой меняются минимум два игрока. При нечётном числе в одной команде будет на одного больше.';

  return (
    <form className="card setup-form" id="setup-card" onSubmit={e => { e.preventDefault(); handleCreate(); }}>
      <div className="setup-step">
        <div className="setup-step-head"><span className="setup-step-no">{stepNo()}</span>Название</div>
        <input
          type="text"
          id="tournament-name"
          className="setup-name"
          aria-label={isMatch ? 'Название матча' : 'Название турнира'}
          placeholder={isMatch ? 'Например, «Среда, поле у школы»' : 'Например, «Летний кубок 2026»'}
          value={name}
          onChange={e => setName(e.target.value)}
        />
        <div className="field-hint">Можно оставить пустым — название подставится автоматически.</div>
      </div>

      <div className="setup-step">
        <div className="setup-step-head">
          <span className="setup-step-no">{stepNo()}</span>Участники
          <span className={'player-count' + (missing ? ' warn' : '')} aria-live="polite">
            {playerCount} {cfg.unitNoun}{missing ? ` · нужно ещё ${missing}` : ' ✓'}
          </span>
        </div>
        <div id="participants-rows">
          {rows.map(r => (
            <ParticipantRow
              key={r.id}
              name={r.name}
              club={r.club}
              showClub={cfg.hasClub}
              duplicate={Boolean(r.name.trim()) && duplicates.includes(r.name.trim())}
              onNameChange={val => updateRow(r.id, { name: val })}
              onClubChange={club => updateRow(r.id, { club })}
              onRemove={() => removeRow(r.id)}
            />
          ))}
        </div>
        <button type="button" className="add-row-btn" onClick={() => addRow()}>+ Добавить участника</button>
        {duplicates.length > 0 && (
          <div className="field-hint field-warn">Имя «{duplicates[0]}» встречается несколько раз — статистика игроков может перепутаться.</div>
        )}
        <PlayerSuggestions title="Игроки последнего матча" players={lastMatchPlayers} added={addedNames} onAdd={addKnownPlayer} />
        <PlayerSuggestions title="Знакомые игроки — нажмите, чтобы добавить" players={otherKnownPlayers} added={addedNames} onAdd={addKnownPlayer} />
        {rulesHint && <div className="field-hint setup-rules">ⓘ {rulesHint}</div>}
      </div>

      {sport === FOOTBALL_DOUBLES && (
        <div className="setup-step">
          <div className="setup-step-head"><span className="setup-step-no">{stepNo()}</span>Клубы</div>
          <DoublesClubPicker clubs={clubPool} onChange={setClubPool} playerCount={playerCount} allowNone />
        </div>
      )}

      {cfg.hasClub && (
        <div className="setup-step">
          <div className="setup-step-head"><span className="setup-step-no">{stepNo()}</span>Клубы</div>
          <div className="random-clubs-panel">
            <div className="random-clubs-heading">Выберите клубы — и раздайте их случайно 🎲</div>
            {clubSlots.length > 0 && (
              <div className="random-club-fields">
                {clubSlots.map(({ id, club }, index) => (
                  <div key={id} className="random-club-field">
                    <span>Клуб {index + 1}</span>
                    <div className="random-club-input">
                      <ClubAutocomplete
                        club={club}
                        onSelect={value => setClubSlots(prev => prev.map(slot => slot.id === id ? { ...slot, club: value } : slot))}
                      />
                      {clubSlots.length > playerCount && (
                        <button
                          type="button"
                          className="p-remove"
                          aria-label={`Убрать клуб ${index + 1}`}
                          onClick={() => setClubSlots(prev => prev.filter(slot => slot.id !== id))}
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="random-clubs-controls">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setClubSlots(prev => appendClubSlots(prev, 1))}>
                + Добавить клуб
              </button>
              <button type="button" className="btn btn-accent btn-sm" onClick={distributeRandomClubs} disabled={!canDrawClubs}>
                🎲 Распределить
              </button>
            </div>
            <div className="field-hint">Клубов нужно не меньше, чем участников. Каждый получит по одному, остальные останутся в списке.</div>
            {historyState === 'loading' && <div className="field-hint" role="status">Загрузка истории клубов…</div>}
            {historyState === 'error' && (
              <div className="form-error" role="alert">
                Не удалось загрузить историю клубов.{' '}
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => {
                  setHistoryState('loading');
                  setHistoryAttempt(attempt => attempt + 1);
                }}>Повторить</button>
              </div>
            )}
          </div>
        </div>
      )}

      {hasFormat && (
        <div className="setup-step">
          <div className="setup-step-head"><span className="setup-step-no">{stepNo()}</span>Формат</div>
          <FormatPicker value={format} onChange={setFormat} options={supportsDoublesLeague ? DOUBLES_FORMATS : undefined} />
          {supportsDoublesLeague && format === 'league' && (
            <div className="field-hint">Во втором круге те же пары играют ответные матчи, поменявшись дома и в гостях. Победа — 3 очка, ничья — 1.</div>
          )}
        </div>
      )}

      {error && <div className="form-error" role="alert">⚠️ {error}</div>}

      <div className="setup-submit">
        <button type="submit" className="btn btn-primary" disabled={creating || missing > 0}>
          {creating ? 'Создаём…' : missing ? `Добавьте ещё ${missing}` : isMatch ? '⚡ Создать матч' : '⚡ Создать турнир'}
        </button>
      </div>
    </form>
  );
}
