import React, { useEffect, useRef, useState } from 'react';
import GroupStage from './GroupStage.jsx';
import Bracket from './Bracket.jsx';
import WinnerBanner from './WinnerBanner.jsx';
import ShareCard from './ShareCard.jsx';
import PenaltyModal from './PenaltyModal.jsx';
import EditScoreConfirmModal from './EditScoreConfirmModal.jsx';
import TurnikLadder from './TurnikLadder.jsx';
import AmericanoBoard from './AmericanoBoard.jsx';
import TeamMatchBoard from './TeamMatchBoard.jsx';
import AddParticipantForm from './AddParticipantForm.jsx';
import ChangeDoublesFormat from './ChangeDoublesFormat.jsx';
import { changeDoublesFormat } from '../../utils/changeDoublesFormat.js';
import ChangeBracketFormat from './ChangeBracketFormat.jsx';
import { changeBracketFormat } from '../../utils/changeBracketFormat.js';
import ParticipantRemoval from './ParticipantRemoval.jsx';
import SaveIndicator from '../SaveIndicator.jsx';
import DeleteTournamentButton from '../DeleteTournamentButton.jsx';
import { useTournament } from '../../context/TournamentContext.jsx';
import { setTournamentPaused } from '../../services/tournaments.js';
import {
  confirmBracketScore, confirmBracketPenalty, clearBracketMatch,
  confirmGroupScore, clearGroupMatch, advanceGroupsToPlayoff, reopenTournament,
} from '../../utils/matchActions.js';
import { swapBracketSlots, movePlayerToGroup } from '../../utils/manualRearrange.js';
import { markPassed, markFailed, undoMark, advanceRound, reopenLadder } from '../../utils/ladderActions.js';
import { confirmAmericanoScore, clearAmericanoScore } from '../../utils/americanoActions.js';
import { getTournamentWinner } from '../../utils/tournamentWinner.js';
import {
  renameTeam, setScore, setPlayedAt, bumpGoal, bumpAssist, bumpOwnGoal, movePlayer, addPlayer,
  reshuffleTeams, applyTeams, finishMatch, reopenMatch,
} from '../../utils/teamMatchActions.js';
import { balanceTeams, findPreviousTeams } from '../../utils/teamBalance.js';
import { loadTeamBalanceData } from '../../services/teamBalance.js';
import { FOOTBALL, FOOTBALL_DOUBLES, getSportConfig } from '../../utils/sportConfig.js';
import { addParticipant } from '../../utils/participantActions.js';
import { removeParticipant } from '../../utils/removeParticipant.js';
import { DRAW_LABEL, getScores } from '../../utils/teamMatchLog.js';


const TEAM_MATCH_BANNER = {
  reopenLabel: '↩️ Вернуть матч (исправить)',
  newLabel: '🔁 Новый матч',
  reopenPrompt: 'Вернуть матч в работу и снять пометку «завершён»? Можно будет исправить счёт и составы.',
};

function teamMatchBannerProps(tournament) {
  const [s1, s2] = getScores(tournament);
  const draw = s1 === s2;
  return {
    ...TEAM_MATCH_BANNER,
    label: draw ? 'Итог матча' : 'Победитель матча',
    icon: draw ? '🤝' : '🏆',
    subText: `${s1} : ${s2}`,
  };
}

export default function TournamentPage({ onHome }) {
  const { tournament, mutate, closeTournament, saveStatus, saveError } = useTournament();
  const [penaltyCtx, setPenaltyCtx] = useState(null);
  const [editCtx, setEditCtx] = useState(null);
  const [advanceError, setAdvanceError] = useState(null);
  const [finishingMatch, setFinishingMatch] = useState(false);
  const [changingStatus, setChangingStatus] = useState(false);
  const [balancing, setBalancing] = useState(false);
  const [balanceInfo, setBalanceInfo] = useState(null);
  const prevStatus = useRef(tournament?.status);
  const [justFinished, setJustFinished] = useState(false);

  useEffect(() => {
    if (!tournament) return;
    if (prevStatus.current === 'active' && tournament.status === 'finished') {
      setJustFinished(true);
    }
    prevStatus.current = tournament.status;
  }, [tournament?.status]);

  if (!tournament) return null;

  const paused = tournament.status === 'paused';
  const editable = tournament.status === 'active' && !changingStatus;
  const cfg = getSportConfig(tournament.sport);
  const isTurnik = cfg.engine === 'turnik-ladder';
  const isAmericano = cfg.engine === 'americano';
  const isBracketGroup = cfg.engine === 'bracket-group';
  const isTeamMatchLog = cfg.engine === 'team-match-log';
  const isGroupFormat = tournament.format === 'group' || tournament.format === 'group+playoff' || tournament.format === 'league';

  function handleGroupConfirm(gIdx, mIdx, s1, s2) {
    mutate(draft => confirmGroupScore(draft, gIdx, mIdx, s1, s2));
  }
  function requestGroupEdit(gIdx, mIdx) {
    const match = tournament.groups[gIdx].matches[mIdx];
    setEditCtx({ type: 'group', gIdx, mIdx, label: `${match.t1} — ${match.t2}` });
  }
  function handleBracketConfirm(rIdx, mIdx, s1, s2) {
    mutate(draft => confirmBracketScore(draft, rIdx, mIdx, s1, s2));
  }
  function requestBracketEdit(rIdx, mIdx) {
    const match = tournament.rounds[rIdx][mIdx];
    setEditCtx({ type: 'bracket', rIdx, mIdx, label: `${match.t1} — ${match.t2}` });
  }
  function handleNeedPenalty(rIdx, mIdx, s1, s2) {
    const match = tournament.rounds[rIdx][mIdx];
    setPenaltyCtx({ rIdx, mIdx, s1, s2, t1: match.t1, t2: match.t2 });
  }
  function handleConfirmPenalty(p1, p2) {
    const { rIdx, mIdx, s1, s2 } = penaltyCtx;
    mutate(draft => confirmBracketPenalty(draft, rIdx, mIdx, s1, s2, p1, p2));
    setPenaltyCtx(null);
  }
  function handleSwap(nameA, nameB) {
    mutate(draft => swapBracketSlots(draft, nameA, nameB));
  }
  function handleMovePlayer(player, targetGroupIdx) {
    mutate(draft => movePlayerToGroup(draft, player, targetGroupIdx));
  }
  function handleAdvance() {
    setAdvanceError(null);
    try {
      mutate(draft => advanceGroupsToPlayoff(draft));
    } catch (err) {
      setAdvanceError(err.message);
    }
  }
  function handleLadderPass(name) {
    mutate(draft => markPassed(draft, name));
  }
  function handleLadderFail(name, reps) {
    mutate(draft => markFailed(draft, name, reps));
  }
  function handleLadderUndo(name) {
    mutate(draft => undoMark(draft, name));
  }
  function handleLadderAdvance() {
    setAdvanceError(null);
    try {
      mutate(draft => advanceRound(draft));
    } catch (err) {
      setAdvanceError(err.message);
    }
  }
  function handleAmericanoConfirm(rIdx, mIdx, s1, s2) {
    mutate(draft => confirmAmericanoScore(draft, rIdx, mIdx, s1, s2));
  }
  function requestAmericanoEdit(rIdx, mIdx) {
    const match = tournament.rounds[rIdx].matches[mIdx];
    setEditCtx({ type: 'americano', rIdx, mIdx, label: `${match.pairA.join(' / ')} — ${match.pairB.join(' / ')}` });
  }
  function runTeamMatchAction(action) {
    setAdvanceError(null);
    try {
      mutate(action);
    } catch (err) {
      setAdvanceError(err.message);
    }
  }
  async function handleTeamMatchFinish() {
    setAdvanceError(null);
    setFinishingMatch(true);
    try {
      await mutate(finishMatch, { optimistic: false });
    } catch (err) {
      setAdvanceError(err.message);
    } finally {
      setFinishingMatch(false);
    }
  }
  // Сила игроков считается по всем реальным матчам (включая открытые), поэтому
  // перед делением подтягиваем свежий список с сервера.
  async function handleBalance() {
    setAdvanceError(null);
    setBalanceInfo(null);
    setBalancing(true);
    try {
      const { tournaments, ratings, stamina, matchCount } = await loadTeamBalanceData(tournament.id);
      const players = (Array.isArray(tournament.players) ? tournament.players : Object.values(tournament.players || {})).filter(Boolean);
      const result = balanceTeams(players, ratings, findPreviousTeams(tournaments, tournament), tournament.teams, { stamina });
      applyTeams(structuredClone(tournament), result.teams);
      mutate(draft => applyTeams(draft, result.teams));
      setBalanceInfo({ ...result, matches: matchCount, newcomers: players.filter(player => !Object.hasOwn(ratings, player)).length });
    } catch (err) {
      setAdvanceError(err.message);
    } finally {
      setBalancing(false);
    }
  }
  function handleAddPlayer(name, side) {
    // Validate before the state updater so the form can display errors reliably.
    addPlayer(structuredClone(tournament), name, side);
    mutate(draft => addPlayer(draft, name, side));
  }
  function handleAddParticipant(participant) {
    const seed = Math.floor(Math.random() * 2 ** 32);
    addParticipant(structuredClone(tournament), participant, seed);
    mutate(draft => addParticipant(draft, participant, seed));
    setPenaltyCtx(null);
    setEditCtx(null);
    setAdvanceError(null);
  }
  function handleRemoveParticipant(player) {
    removeParticipant(structuredClone(tournament), player);
    mutate(draft => removeParticipant(draft, player));
    // Match indices and pairings may have changed after removing a participant.
    setPenaltyCtx(null);
    setEditCtx(null);
    setAdvanceError(null);
  }
  function confirmEdit() {
    if (!editCtx) return;
    if (editCtx.type === 'group') {
      mutate(draft => clearGroupMatch(draft, editCtx.gIdx, editCtx.mIdx));
    } else if (editCtx.type === 'bracket') {
      mutate(draft => clearBracketMatch(draft, editCtx.rIdx, editCtx.mIdx));
    } else {
      mutate(draft => clearAmericanoScore(draft, editCtx.rIdx, editCtx.mIdx));
    }
    setEditCtx(null);
  }
  function handleReopen() {
    setJustFinished(false);
    mutate(draft => {
      if (isTurnik) reopenLadder(draft);
      else if (isTeamMatchLog) reopenMatch(draft);
      else reopenTournament(draft);
    });
  }
  function handleNewTournament() {
    setJustFinished(false);
    closeTournament();
    onHome();
  }

  async function handleTogglePause() {
    setChangingStatus(true);
    setAdvanceError(null);
    try {
      const saved = await mutate(draft => setTournamentPaused(draft, !paused), {
        optimistic: false,
        allowPaused: paused,
      });
      if (saved && !paused) handleNewTournament();
    } catch (err) {
      setAdvanceError(err.message);
    } finally {
      setChangingStatus(false);
    }
  }

  const winner = tournament.status === 'finished' ? getTournamentWinner(tournament) : null;
  const canAddParticipant = editable && (isAmericano || (isBracketGroup && cfg.sport === FOOTBALL));
  const canManage = editable && !finishingMatch;

  return (
    <div className="tournament-stack">
      {tournament.status !== 'finished' && (
        <div className="tournament-toolbar">
          {paused && <span role="status">⏸ {isTeamMatchLog ? 'Матч' : 'Турнир'} на паузе</span>}
          <SaveIndicator status={saveStatus} error={saveError} />
          <button
            type="button"
            className={`btn ${paused ? 'btn-primary' : 'btn-secondary'} btn-sm`}
            disabled={changingStatus || saveStatus === 'saving' || finishingMatch || balancing}
            onClick={handleTogglePause}
          >
            {paused ? '▶ Возобновить' : '⏸ Приостановить'} {isTeamMatchLog ? 'матч' : 'турнир'}
          </button>
        </div>
      )}

      {winner && (
        <WinnerBanner
          tournament={tournament}
          celebrate={justFinished}
          onNewTournament={handleNewTournament}
          onReopen={handleReopen}
          {...(isTeamMatchLog ? teamMatchBannerProps(tournament) : {})}
        />
      )}

      {isTurnik && (
        <TurnikLadder
          tournament={tournament}
          editable={editable}
          onPass={handleLadderPass}
          onFail={handleLadderFail}
          onUndo={handleLadderUndo}
          onAdvance={handleLadderAdvance}
        />
      )}

      {isAmericano && (
        <AmericanoBoard
          key={`${tournament.id}-${tournament.players.length}`}
          tournament={tournament}
          editable={editable}
          onConfirm={handleAmericanoConfirm}
          onEdit={requestAmericanoEdit}
        />
      )}

      {isTeamMatchLog && (
        <TeamMatchBoard
          tournament={tournament}
          editable={editable && !finishingMatch}
          onRenameTeam={(side, name) => runTeamMatchAction(draft => renameTeam(draft, side, name))}
          onSetScore={(side, value) => runTeamMatchAction(draft => setScore(draft, side, value))}
          onSetDate={ts => runTeamMatchAction(draft => setPlayedAt(draft, ts))}
          onBumpGoal={(side, player, delta) => runTeamMatchAction(draft => bumpGoal(draft, side, player, delta))}
          onBumpAssist={(side, player, delta) => runTeamMatchAction(draft => bumpAssist(draft, side, player, delta))}
          onBumpOwnGoal={(side, player, delta) => runTeamMatchAction(draft => bumpOwnGoal(draft, side, player, delta))}
          onMovePlayer={(player, toSide) => runTeamMatchAction(draft => movePlayer(draft, player, toSide))}
          onAddPlayer={handleAddPlayer}
          onReshuffle={() => { setBalanceInfo(null); runTeamMatchAction(draft => reshuffleTeams(draft)); }}
          onBalance={handleBalance}
          balancing={balancing}
          balanceInfo={balanceInfo}
          onFinish={handleTeamMatchFinish}
        />
      )}

      {isBracketGroup && isGroupFormat && (
        <GroupStage
          key={tournament.players.length}
          tournament={tournament}
          editable={editable}
          onConfirmMatch={handleGroupConfirm}
          onEditMatch={requestGroupEdit}
          onAdvance={handleAdvance}
          onMovePlayer={handleMovePlayer}
        />
      )}

      {isBracketGroup && tournament.rounds && tournament.rounds.length > 0 && (
        <Bracket
          key={tournament.players.length}
          tournament={tournament}
          editable={editable}
          onConfirm={handleBracketConfirm}
          onNeedPenalty={handleNeedPenalty}
          onEdit={requestBracketEdit}
          onSwap={handleSwap}
        />
      )}
      {advanceError && <div className="form-error" role="alert">⚠️ {advanceError}</div>}

      {tournament.status === 'active' && <ShareCard tournamentId={tournament.id} tournamentName={tournament.name} />}

      <details className="manage-panel gl-card">
        <summary>
          <span className="gl-ico" aria-hidden="true">
            <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d="M3 6h8M15 6h2M3 14h2M9 14h8" />
              <circle cx="13" cy="6" r="2" />
              <circle cx="7" cy="14" r="2" />
            </svg>
          </span>
          <span className="manage-panel-title">Управление {isTeamMatchLog ? 'матчем' : 'турниром'}</span>
          <span className="manage-panel-hint">
            {canManage ? (isBracketGroup || tournament.sport === FOOTBALL_DOUBLES ? 'участники, формат, удаление' : 'участники, удаление') : 'удаление'}
          </span>
        </summary>
        <div className="manage-panel-body">
          {editable && tournament.sport === FOOTBALL_DOUBLES && <ChangeDoublesFormat
            key={`format-${tournament.id}`}
            tournament={tournament}
            onChange={format => {
              const seed = Math.floor(Math.random() * 2 ** 32);
              changeDoublesFormat(structuredClone(tournament), format, seed);
              mutate(draft => changeDoublesFormat(draft, format, seed));
              setPenaltyCtx(null);
              setEditCtx(null);
            }}
          />}
          {editable && isBracketGroup && <ChangeBracketFormat
            key={`bracket-format-${tournament.id}`}
            tournament={tournament}
            onChange={(format, seed) => {
              changeBracketFormat(structuredClone(tournament), format, seed);
              mutate(draft => changeBracketFormat(draft, format, seed));
              setPenaltyCtx(null);
              setEditCtx(null);
              setAdvanceError(null);
            }}
          />}
          {canAddParticipant && (
            <AddParticipantForm key={`add-${tournament.id}`} tournament={tournament} onAdd={handleAddParticipant} />
          )}
          {canManage && <ParticipantRemoval key={`remove-${tournament.id}`} tournament={tournament} onRemove={handleRemoveParticipant} />}
          <div className="danger-zone">
            <div className="danger-zone-text">
              <b>Удалить {isTeamMatchLog ? 'матч' : 'турнир'}</b>
              Все результаты будут удалены из списка и истории без возможности восстановления.
            </div>
            <DeleteTournamentButton tournament={tournament} onDeleted={onHome} className="btn btn-ghost-danger btn-sm" hold />
          </div>
        </div>
      </details>

      {isBracketGroup && <PenaltyModal ctx={penaltyCtx} onConfirm={handleConfirmPenalty} onClose={() => setPenaltyCtx(null)} />}
      <EditScoreConfirmModal ctx={editCtx} onConfirm={confirmEdit} onClose={() => setEditCtx(null)} />
    </div>
  );
}
