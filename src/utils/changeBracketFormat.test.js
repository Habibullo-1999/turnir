import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTournamentPayload } from './createTournamentPayload.js';
import { changeBracketFormat, formatChangeLoss } from './changeBracketFormat.js';
import { confirmGroupScore, confirmBracketScore } from './matchActions.js';
import { FOOTBALL, TT_SINGLES } from './sportConfig.js';

const create = (format, count = 4, sport = FOOTBALL) => ({
  ...buildTournamentPayload({ name: 'Т', format, sport, participants: Array.from({ length: count }, (_, i) => ({ name: `И${i + 1}` })) }),
  status: 'active',
});
const playedGroupMatches = t => t.groups.flatMap(group => group.matches).filter(match => match.played);

test('switches between every format and keeps the roster', () => {
  const formats = ['playoff', 'group', 'group+playoff', 'league'];
  for (const from of formats) {
    for (const to of formats) {
      const draft = create(from, 6);
      changeBracketFormat(draft, to, 7);
      assert.equal(draft.format, to);
      assert.equal(draft.status, 'active');
      if (to === 'playoff') assert.ok(draft.rounds.length > 0 && draft.groups.length === 0);
      else assert.ok(draft.groups.length > 0 && draft.rounds.length === 0);
      const inGroups = new Set(draft.groups.flatMap(group => group.players));
      if (to !== 'playoff') assert.deepEqual([...inGroups].sort(), [...draft.players].sort());
    }
  }
});

test('group results carry over to league, including home/away orientation', () => {
  const draft = create('group', 4);
  const match = draft.groups[0].matches[0];
  confirmGroupScore(draft, 0, 0, 3, 1);
  assert.equal(formatChangeLoss(draft, 'league', 1), 0);
  changeBracketFormat(draft, 'league', 1);
  const played = playedGroupMatches(draft);
  assert.equal(played.length, 1);
  assert.deepEqual([played[0].t1, played[0].t2, played[0].score1, played[0].score2], [match.t1, match.t2, 3, 1]);
});

test('switching league → group keeps one leg per pair and reports the lost one', () => {
  const draft = create('league', 4, TT_SINGLES);
  confirmGroupScore(draft, 0, 0, 3, 0);
  const { t1, t2 } = draft.groups[0].matches[0];
  changeBracketFormat(draft, 'group', 1);
  const played = playedGroupMatches(draft);
  assert.equal(played.length, 1);
  const sameOrder = played[0].t1 === t1;
  assert.deepEqual([played[0].score1, played[0].score2], sameOrder ? [3, 0] : [0, 3]);
  assert.equal(new Set([played[0].t1, played[0].t2]).size, 2);
  assert.ok([t1, t2].includes(played[0].t1));
});

test('group ↔ group+playoff keeps the same groups and results', () => {
  const draft = create('group', 6);
  confirmGroupScore(draft, 0, 0, 2, 2);
  const groups = structuredClone(draft.groups);
  changeBracketFormat(draft, 'group+playoff', 3);
  assert.deepEqual(draft.groups, groups);
  changeBracketFormat(draft, 'group', 3);
  assert.deepEqual(draft.groups, groups);
});

test('playoff results are reported as lost and the change is deterministic per seed', () => {
  const draft = create('playoff', 4);
  confirmBracketScore(draft, 0, 0, 2, 0);
  assert.equal(formatChangeLoss(draft, 'league', 5), 1);
  const other = structuredClone(draft);
  changeBracketFormat(draft, 'league', 5);
  changeBracketFormat(other, 'league', 5);
  assert.deepEqual(draft, other);
  assert.equal(playedGroupMatches(draft).length, 0);
});

test('finishes immediately when every carried match is already played', () => {
  const draft = create('group+playoff', 3);
  draft.groups[0].matches.forEach((_, index) => confirmGroupScore(draft, 0, index, 1, 0));
  assert.equal(draft.status, 'active');
  changeBracketFormat(draft, 'group', 1);
  assert.equal(draft.status, 'finished');
  assert.ok(draft.winner);
});

test('rejects finished tournaments and unknown formats', () => {
  assert.throws(() => changeBracketFormat({ ...create('group'), status: 'finished' }, 'league'));
  assert.throws(() => changeBracketFormat(create('group'), 'americano'));
});
