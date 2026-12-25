import { calcStandings } from './groups.js';

function emptyStat() {
  return { wins: 0, draws: 0, losses: 0, played: 0, goalsFor: 0, goalsAgainst: 0 };
}

// Per-player wins/played/goals across one tournament, plus the champion's
// name — computed once, at the moment a tournament finishes, and stored on
// the tournament record (mirrors the original buildHistoryEntry snapshot).
export function computeTournamentResult(tournament) {
  let winner = null;
  if (tournament.rounds && tournament.rounds.length) {
    const finalMatch = tournament.rounds[tournament.rounds.length - 1][0];
    winner = finalMatch.winner && finalMatch.winner !== 'BYE' ? finalMatch.winner : null;
  } else if (tournament.groups && tournament.groups.length) {
    const groupStandings = tournament.groups.map(group => calcStandings(group));
    if (groupStandings.length === 1) {
      winner = groupStandings[0][0]?.name || null;
    } else {
      // Players from different groups have no head-to-head result, so only
      // common overall statistics can be compared here.
      const allStandings = groupStandings.flat();
      allStandings.sort((a, b) => b.pts - a.pts || b.diff - a.diff || b.gf - a.gf);
      winner = allStandings[0]?.name || null;
    }
  }

  const stats = {};
  (tournament.players || []).forEach(p => { stats[p] = emptyStat(); });

  (tournament.rounds || []).forEach(round => {
    round.forEach(m => {
      if (!m.winner || m.t1 === 'BYE' || m.t2 === 'BYE' || m.score1 == null) return;
      if (!stats[m.t1]) stats[m.t1] = emptyStat();
      if (!stats[m.t2]) stats[m.t2] = emptyStat();
      stats[m.t1].played++; stats[m.t2].played++;
      stats[m.t1].goalsFor += m.score1; stats[m.t1].goalsAgainst += m.score2;
      stats[m.t2].goalsFor += m.score2; stats[m.t2].goalsAgainst += m.score1;
      if (m.winner === m.t1) { stats[m.t1].wins++; stats[m.t2].losses++; }
      else { stats[m.t2].wins++; stats[m.t1].losses++; }
    });
  });

  (tournament.groups || []).forEach(group => {
    group.matches.forEach(m => {
      if (!m.played || m.score1 == null) return;
      if (!stats[m.t1]) stats[m.t1] = emptyStat();
      if (!stats[m.t2]) stats[m.t2] = emptyStat();
      stats[m.t1].played++; stats[m.t2].played++;
      stats[m.t1].goalsFor += m.score1; stats[m.t1].goalsAgainst += m.score2;
      stats[m.t2].goalsFor += m.score2; stats[m.t2].goalsAgainst += m.score1;
      if (m.score1 > m.score2) { stats[m.t1].wins++; stats[m.t2].losses++; }
      else if (m.score2 > m.score1) { stats[m.t2].wins++; stats[m.t1].losses++; }
      else { stats[m.t1].draws++; stats[m.t2].draws++; }
    });
  });

  return { winner, stats };
}

// Returns true once the tournament has a decided champion: final bracket
// match won (playoff / group+playoff-after-advance), or every group match
// played (group / league).
export function isTournamentComplete(tournament) {
  if (tournament.format === 'playoff' || (tournament.format === 'group+playoff' && tournament.rounds?.length)) {
    if (!tournament.rounds?.length) return false;
    const finalMatch = tournament.rounds[tournament.rounds.length - 1][0];
    return Boolean(finalMatch.winner && finalMatch.winner !== 'BYE');
  }
  if (tournament.format === 'group+playoff') return false; // waiting on advanceToPlayoff
  return (tournament.groups || []).length > 0 && tournament.groups.every(g => g.matches.every(m => m.played));
}

// Все сыгранные матчи турнира в порядке игры (группы, затем плей-офф) с теми
// же правилами пропуска, что и в computeTournamentResult: BYE и матчи без
// счёта не считаются. `winner` — null для ничьей в группе; `penalties` —
// матч решён серией пенальти. Раунды 2×2 («Американо») — объекты
// `{ matches, byes }` с парами вместо t1/t2: личных встреч в них нет, пропускаем.
export function playedMatches(tournament) {
  const matches = [];
  (tournament.groups || []).forEach(group => {
    (group.matches || []).forEach(m => {
      if (!m.played || m.score1 == null) return;
      const winner = m.score1 > m.score2 ? m.t1 : m.score2 > m.score1 ? m.t2 : null;
      matches.push({ t1: m.t1, t2: m.t2, score1: m.score1, score2: m.score2, winner, penalties: false });
    });
  });
  (tournament.rounds || []).forEach(round => {
    if (!Array.isArray(round)) return;
    round.forEach(m => {
      if (!m.winner || m.t1 === 'BYE' || m.t2 === 'BYE' || m.score1 == null) return;
      matches.push({ t1: m.t1, t2: m.t2, score1: m.score1, score2: m.score2, winner: m.winner, penalties: m.pen1 != null && m.pen2 != null });
    });
  });
  return matches;
}
