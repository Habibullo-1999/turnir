import { getSportConfig } from './sportConfig.js';
import { computeMatchStats, getTeams } from './teamMatchLog.js';
import { getTournamentWinner } from './tournamentWinner.js';

// Все сыгранные матчи одного игрока по истории — для его страницы.
// Каждый матч: { id, entry, opponent, partner, scores: [свои, соперника],
// result: 'win'|'draw'|'loss', penalties, stage, focus }. `focus` указывает,
// какой матч подсветить в карточке турнира (HistoryModal).

function finishedTime(entry) {
  if (entry.playedAt) return entry.playedAt;
  if (entry.finishedAt) return new Date(entry.finishedAt).getTime() || 0;
  if (entry.date) {
    const [day, month, year] = String(entry.date).split('.').map(Number);
    if (day && month && year) return new Date(year, month - 1, day).getTime();
  }
  return entry.createdAt || parseInt(entry.id, 10) || 0;
}

function resultOf(own, opp) {
  return own > opp ? 'win' : own < opp ? 'loss' : 'draw';
}

// Клуб участника в турнире (эмблема/флаг), если он был выбран.
function clubOf(entry, player) {
  const meta = (entry.participantMeta || entry.playerMeta || {})[player];
  return meta?.club ? meta : null;
}

function bracketGroupMatches(entry, name) {
  const ownClub = clubOf(entry, name);
  const out = [];
  (entry.groups || []).forEach((group, g) => {
    (group.matches || []).forEach((m, i) => {
      if (!m.played || m.score1 == null) return;
      const side = m.t1 === name ? 0 : m.t2 === name ? 1 : -1;
      if (side < 0) return;
      const scores = side === 0 ? [m.score1, m.score2] : [m.score2, m.score1];
      out.push({
        id: `${entry.id}:g${g}:${i}`, opponent: side === 0 ? m.t2 : m.t1, scores,
        ownClub, oppClub: clubOf(entry, side === 0 ? m.t2 : m.t1),
        result: resultOf(...scores), penalties: false,
        stage: entry.format === 'league' ? 'Лига' : group.name || 'Группа',
        focus: { kind: 'group', g, m: i },
      });
    });
  });
  (entry.rounds || []).forEach((round, r) => {
    round.forEach((m, i) => {
      if (!m.winner || m.t1 === 'BYE' || m.t2 === 'BYE' || m.score1 == null) return;
      const side = m.t1 === name ? 0 : m.t2 === name ? 1 : -1;
      if (side < 0) return;
      const scores = side === 0 ? [m.score1, m.score2] : [m.score2, m.score1];
      const penalties = m.pen1 != null && m.pen2 != null;
      out.push({
        id: `${entry.id}:r${r}:${i}`, opponent: side === 0 ? m.t2 : m.t1, scores,
        ownClub, oppClub: clubOf(entry, side === 0 ? m.t2 : m.t1),
        result: m.winner === name ? 'win' : 'loss', penalties,
        penaltyScores: penalties ? (side === 0 ? [m.pen1, m.pen2] : [m.pen2, m.pen1]) : null,
        stage: (entry.roundLabels || [])[r] || `Раунд ${r + 1}`,
        focus: { kind: 'round', r, m: i },
      });
    });
  });
  return out;
}

function americanoMatches(entry, name) {
  const out = [];
  (entry.rounds || []).forEach((round, r) => {
    (round.matches || []).forEach((m, i) => {
      if (!m.played) return;
      const side = m.pairA?.includes(name) ? 0 : m.pairB?.includes(name) ? 1 : -1;
      if (side < 0) return;
      const own = side === 0 ? m.pairA : m.pairB;
      const opp = side === 0 ? m.pairB : m.pairA;
      const scores = side === 0 ? [m.score1, m.score2] : [m.score2, m.score1];
      out.push({
        id: `${entry.id}:a${r}:${i}`, opponent: opp.join(' / '), partner: own.filter(p => p !== name).join(' / ') || null,
        scores, result: resultOf(...scores), penalties: false, stage: `Раунд ${r + 1}`,
        ownClub: (side === 0 ? m.clubA : m.clubB)?.club ? (side === 0 ? m.clubA : m.clubB) : null,
        oppClub: (side === 0 ? m.clubB : m.clubA)?.club ? (side === 0 ? m.clubB : m.clubA) : null,
        focus: { kind: 'americano', r, m: i },
      });
    });
  });
  return out;
}

function teamMatch(entry, name) {
  const row = computeMatchStats(entry).find(item => item.name === name);
  if (!row) return [];
  const teams = getTeams(entry);
  return [{
    id: `${entry.id}:t`, opponent: teams[1 - row.teamSide]?.name || 'Соперник', partner: row.team,
    scores: [row.gf, row.ga], result: row.result, penalties: false, stage: 'Матч',
    goals: row.goals, assists: row.assists, focus: { kind: 'team' },
  }];
}

export function playerMatches(history, name) {
  const matches = [];
  history.forEach(entry => {
    const engine = getSportConfig(entry.sport).engine;
    const list = engine === 'bracket-group' ? bracketGroupMatches(entry, name)
      : engine === 'americano' ? americanoMatches(entry, name)
      : engine === 'team-match-log' ? teamMatch(entry, name)
      : [];
    const when = finishedTime(entry);
    list.forEach(match => matches.push({ ...match, entry, when }));
  });
  // Новые турниры сверху, внутри турнира — по порядку игр с конца.
  return matches.sort((a, b) => b.when - a.when);
}

export function playerSummary(history, name, matches) {
  const summary = { played: matches.length, wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0, tournaments: 0, trophies: 0 };
  matches.forEach(match => {
    summary[match.result === 'win' ? 'wins' : match.result === 'loss' ? 'losses' : 'draws']++;
    summary.goalsFor += match.scores[0] || 0;
    summary.goalsAgainst += match.scores[1] || 0;
  });
  history.forEach(entry => {
    const inEntry = (entry.players || []).includes(name) || matches.some(match => match.entry === entry);
    if (!inEntry) return;
    summary.tournaments++;
    if (getSportConfig(entry.sport).engine !== 'team-match-log' && isWinner(entry, name)) summary.trophies++;
  });
  return summary;
}

const FORMAT_LABEL = { playoff: 'Плей-офф', group: 'Групповой', 'group+playoff': 'Группы + плей-офф', league: 'Лига' };

function isWinner(entry, name) {
  const winner = getTournamentWinner(entry);
  return Boolean(winner) && String(winner).split(/\s*(?:\/|&)\s*/).includes(name);
}

// Клуб, с которым игрок выиграл турнир. В 2×2 клуб — у пары в матчах.
function championClub(entry, name) {
  const meta = (entry.participantMeta || entry.playerMeta || {})[name];
  if (meta?.club) return meta;
  for (const round of entry.rounds || []) {
    for (const match of round.matches || []) {
      if (match.pairA?.includes(name) && match.clubA?.club) return match.clubA;
      if (match.pairB?.includes(name) && match.clubB?.club) return match.clubB;
    }
  }
  return null;
}

// Финал плей-офф, если он есть, — чтобы открыть окно турнира прямо на нём.
function finalFocus(entry) {
  const rounds = entry.rounds || [];
  const last = rounds.length - 1;
  if (last < 0 || !Array.isArray(rounds[last])) return null;
  const index = rounds[last].findIndex(match => match && match.winner);
  return index < 0 ? null : { kind: 'round', r: last, m: index };
}

// Все чемпионства игрока: турнир, клуб (если был), напарник в 2×2.
export function playerChampionships(history, name) {
  return history
    .filter(entry => getSportConfig(entry.sport).engine !== 'team-match-log' && isWinner(entry, name))
    .map(entry => {
      const winner = String(getTournamentWinner(entry));
      const partners = winner.split(/\s*(?:\/|&)\s*/).filter(member => member !== name);
      return {
        entry,
        when: finishedTime(entry),
        club: championClub(entry, name),
        partner: partners.join(' / ') || null,
        format: FORMAT_LABEL[entry.format] || (getSportConfig(entry.sport).engine === 'americano' ? 'Американо' : null),
        focus: finalFocus(entry),
      };
    })
    .sort((a, b) => b.when - a.when);
}

// Сводка «клуб → сколько титулов» для заголовка блока.
export function championshipsByClub(championships) {
  const byClub = new Map();
  championships.forEach(item => {
    const key = item.club?.club || '';
    const row = byClub.get(key) || { club: item.club, count: 0 };
    row.count++;
    byClub.set(key, row);
  });
  return [...byClub.values()].sort((a, b) => b.count - a.count || (a.club ? 0 : 1) - (b.club ? 0 : 1));
}
