import { nextPow2, shuffle, buildRounds, propagateWinners } from './bracket.js';
import { buildGroups, buildLeague } from './groups.js';
import { getSportConfig } from './sportConfig.js';
import { finishIfComplete } from './matchActions.js';

export const BRACKET_FORMATS = ['playoff', 'group', 'group+playoff', 'league'];
const GROUP_STAGE = new Set(['group', 'group+playoff']);

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const isPlayedBracketMatch = match => match.score1 != null && match.t1 !== 'BYE' && match.t2 !== 'BYE';

// Переносит счёт сыгранных групповых матчей в новые встречи тех же соперников.
// Возвращает, сколько сыгранных матчей перенести не удалось.
function carryGroupResults(oldGroups, newGroups) {
  const pool = oldGroups.flatMap(group => group.matches).filter(match => match.played);
  const take = (t1, t2) => {
    const index = pool.findIndex(match => match.t1 === t1 && match.t2 === t2);
    if (index < 0) return null;
    return pool.splice(index, 1)[0];
  };
  for (const group of newGroups) {
    for (const match of group.matches) {
      const same = take(match.t1, match.t2);
      // В лиге «дома и в гостях» порядок соперников важен, в остальных форматах — нет.
      const reversed = !same && !match.home ? take(match.t2, match.t1) : null;
      const source = same || reversed;
      if (!source) continue;
      match.score1 = reversed ? source.score2 : source.score1;
      match.score2 = reversed ? source.score1 : source.score2;
      match.played = true;
    }
  }
  return pool.length;
}

function buildPlayoff(players, random) {
  const seeded = shuffle(players, random);
  while (seeded.length < nextPow2(players.length)) seeded.push('BYE');
  const { rounds, roundLabels } = buildRounds(seeded);
  propagateWinners(rounds);
  return { rounds, roundLabels };
}

function rebuild(draft, format, seed) {
  const cfg = getSportConfig(draft.sport);
  const random = seededRandom(seed);
  const updated = structuredClone(draft);
  const oldGroups = draft.groups || [];
  const playedPlayoff = (draft.rounds || []).flat().filter(isPlayedBracketMatch).length;
  updated.format = format;

  if (format === 'playoff') {
    Object.assign(updated, { groups: [], ...buildPlayoff(draft.players, random) });
    return { updated, lost: oldGroups.flatMap(group => group.matches).filter(match => match.played).length + playedPlayoff };
  }

  // Группы ↔ группы + плей-офф: состав групп и сыгранные матчи не трогаем.
  if (GROUP_STAGE.has(format) && GROUP_STAGE.has(draft.format)) {
    if (format === 'group') Object.assign(updated, { rounds: [], roundLabels: [] });
    return { updated, lost: format === 'group' ? playedPlayoff : 0 };
  }

  updated.groups = format === 'league'
    ? buildLeague(draft.players, { double: cfg.doubleRoundRobinLeague, random })
    : buildGroups(draft.players, random);
  updated.rounds = [];
  updated.roundLabels = [];
  return { updated, lost: carryGroupResults(oldGroups, updated.groups) + playedPlayoff };
}

// Сколько сыгранных матчей пропадёт при смене формата — для предупреждения.
export function formatChangeLoss(tournament, format, seed) {
  return rebuild(tournament, format, seed).lost;
}

// Seed передаётся из обработчика, чтобы повторное применение мутации при
// сохранении дало ту же жеребьёвку, что и оптимистическое обновление.
export function changeBracketFormat(draft, format, seed = 0) {
  if (getSportConfig(draft.sport).engine !== 'bracket-group' || draft.status !== 'active') {
    throw new Error('Смена формата доступна только для активного турнира.');
  }
  if (!BRACKET_FORMATS.includes(format)) throw new Error('Неизвестный формат турнира.');
  if (draft.format === format) return;
  if (draft.players.length < 2) throw new Error('Для смены формата нужно минимум 2 участника.');

  const { updated } = rebuild(draft, format, seed);
  draft.format = updated.format;
  draft.groups = updated.groups;
  draft.rounds = updated.rounds;
  draft.roundLabels = updated.roundLabels;
  delete draft.winner;
  delete draft.stats;
  delete draft.finishedAt;
  delete draft.date;
  finishIfComplete(draft);
}
