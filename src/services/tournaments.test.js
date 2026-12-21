import test from 'node:test';
import assert from 'node:assert/strict';
import { deleteTournament, getTournament, listAll, listHistory, listUnfinished, setTournamentPaused, updateTournament } from './tournaments.js';
import { assignRandomClubs, getClubStatsByPlayer } from '../utils/randomClubAssignment.js';

function response(status = 200, body = {}, etag = 'e1') {
  return { ok: status === 200, status, json: async () => body, headers: { get: () => etag } };
}

// Minimal in-memory Firebase node supporting GET (with ETag) and if-match PUT.
function fakeNode(initial) {
  let value = initial;
  let version = 1;
  return {
    get value() { return value; },
    // Simulates a write from another device.
    externalWrite(next) { value = next; version += 1; },
    async fetch(_url, options = {}) {
      const etag = `v${version}`;
      if (!options.method) return response(200, value, etag);
      if (options.method === 'PUT') {
        if (options.headers?.['if-match'] !== etag) return response(412, value, etag);
        value = JSON.parse(options.body);
        version += 1;
        return response(200, value, `v${version}`);
      }
      return response();
    },
  };
}

const noop = () => {};

test('pausing and resuming preserve the tournament and prevent edits while paused', async t => {
  const initial = {
    id: 'pause-resume', status: 'active', sport: 'football',
    players: ['A', 'B'], participantMeta: { A: { club: 'Реал' }, B: { club: 'Барса' } },
    groups: [{ matches: [{ t1: 'A', t2: 'B', score1: 2, score2: 1, played: true }] }],
  };
  const node = fakeNode(initial);
  t.mock.method(globalThis, 'fetch', (url, options) => node.fetch(url, options));

  const paused = await updateTournament(initial.id, draft => setTournamentPaused(draft, true));
  assert.deepEqual(paused, { ...initial, status: 'paused', updatedAt: paused.updatedAt });
  await assert.rejects(updateTournament(initial.id, draft => { draft.groups = []; }), /приостановлен/);
  assert.deepEqual(node.value, paused);

  const resumed = await updateTournament(initial.id, draft => setTournamentPaused(draft, false), { allowPaused: true });
  assert.deepEqual(resumed, { ...initial, updatedAt: resumed.updatedAt });
  assert.deepEqual(node.value, resumed);
});

test('a pause from another device blocks a stale score update', async t => {
  const initial = { id: 'concurrent-pause', status: 'active', scores: [] };
  const node = fakeNode(initial);
  t.mock.method(globalThis, 'fetch', (url, options) => node.fetch(url, options));
  await getTournament(initial.id);
  node.externalWrite({ ...initial, status: 'paused' });
  await assert.rejects(updateTournament(initial.id, draft => { draft.scores.push(1); }), /приостановлен/);
  assert.deepEqual(node.value, { ...initial, status: 'paused' });
});

test('paused tournaments stay available and their clubs count toward the next draw', async t => {
  const finished = { id: '100', status: 'finished', players: ['A'], participantMeta: { A: { club: 'Барса' } }, updatedAt: 400 };
  const paused = { id: '200', status: 'paused', players: ['A'], participantMeta: { A: { club: 'Реал' } } };
  const active = { id: '300', status: 'active', players: ['B'], participantMeta: { B: { club: 'Милан' } } };
  t.mock.method(globalThis, 'fetch', async () => response(200, { finished, paused, active }));

  assert.deepEqual(await listUnfinished(), [active, paused]);
  assert.deepEqual(await listHistory(), [finished]);
  const stats = getClubStatsByPlayer(await listAll(), 'football', 'football');
  assert.equal(stats.get('a').lastClub, 'реал');
  assert.equal(stats.get('a').frequency.get('реал'), 1);
  assert.equal(stats.get('a').frequency.get('барса'), 0.8);
  assert.equal(stats.get('b').lastClub, 'милан');
  const clubs = [{ club: 'Реал' }, { club: 'Барса' }];
  assert.equal(assignRandomClubs([{ id: 1, name: 'A' }], clubs, stats).get(1).club, 'Барса');
});

test('loading repairs unplayed return clubs without writing and the next edit saves the repair', async t => {
  const first = {
    pairA: ['A', 'B'], pairB: ['C', 'D'], played: true, score1: 3, score2: 1,
    clubA: { club: 'Арсенал' }, clubB: { club: 'Барселона' },
  };
  const second = {
    pairA: ['C', 'D'], pairB: ['A', 'B'], played: false, score1: null, score2: null,
    clubA: { club: 'Старый клуб 1' }, clubB: { club: 'Старый клуб 2' },
  };
  const initial = {
    id: 'legacy-doubles-clubs', sport: 'football-2x2', format: 'league', status: 'active',
    players: ['A', 'B', 'C', 'D'], rounds: [{ matches: [first], byes: [] }, { matches: [second], byes: [] }],
  };
  const node = fakeNode(structuredClone(initial));
  const methods = [];
  t.mock.method(globalThis, 'fetch', (...args) => {
    methods.push(args[1]?.method || 'GET');
    return node.fetch(...args);
  });
  const loaded = await getTournament(initial.id);
  assert.deepEqual(methods, ['GET']);
  assert.deepEqual(node.value, initial);
  assert.deepEqual(loaded.rounds[0].matches[0], first);
  assert.deepEqual(loaded.rounds[1].matches[0].clubA, first.clubB);
  assert.deepEqual(loaded.rounds[1].matches[0].clubB, first.clubA);
  const saved = await updateTournament(initial.id, draft => { draft.name = 'Новое имя'; });
  assert.deepEqual(methods, ['GET', 'PUT']);
  assert.deepEqual(saved.rounds, loaded.rounds);
  assert.deepEqual(node.value.rounds, loaded.rounds);
});

test('deletes both active and finished tournaments at their own paths', async t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url, method: options.method });
    return response();
  });
  for (const status of ['active', 'finished']) {
    const id = `delete-${status}`;
    await deleteTournament({ id, status });
    assert.ok(calls.at(-1).url.endsWith(`/tournaments/${id}.json`));
    assert.equal(calls.at(-1).method, 'DELETE');
  }
});

test('rejects missing and unsafe identifiers before making a request', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => response());
  for (const tournament of [null, {}, { id: '' }, { id: 123 }, { id: '../other' }, { id: 'id?other' }, { id: 'id#fragment' }, { id: 'id\n' }]) {
    await assert.rejects(deleteTournament(tournament), /идентификатор/);
  }
  assert.equal(fetch.mock.callCount(), 0);
});

test('waits for previous autosaves and blocks queued and future saves after deletion', async t => {
  const calls = [];
  let releaseSave;
  const saveGate = new Promise(resolve => { releaseSave = resolve; });
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    if (!options.method) return response();
    calls.push(options.method);
    if (options.method === 'PUT') await saveGate;
    return response();
  });
  const tournament = { id: 'delete-with-autosave', status: 'active' };
  const saving = updateTournament(tournament.id, noop);
  const deleting = deleteTournament(tournament);
  const queuedSave = assert.rejects(updateTournament(tournament.id, noop), /уже удалён/);
  while (!calls.length) await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(calls, ['PUT']);
  releaseSave();
  await Promise.all([saving, deleting, queuedSave]);
  assert.deepEqual(calls, ['PUT', 'DELETE']);
  await assert.rejects(updateTournament(tournament.id, noop), /уже удалён/);
  assert.deepEqual(calls, ['PUT', 'DELETE']);
});

test('failed deletion surfaces the error, allows saving and can be retried', async t => {
  const calls = [];
  let rejectDelete = true;
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    if (!options.method) return response();
    calls.push(options.method);
    return response(options.method === 'DELETE' && rejectDelete ? 403 : 200);
  });
  const tournament = { id: 'delete-retry', status: 'active' };
  await assert.rejects(deleteTournament(tournament), /403/);
  await updateTournament(tournament.id, noop);
  rejectDelete = false;
  await deleteTournament(tournament);
  await assert.rejects(updateTournament(tournament.id, noop), /уже удалён/);
  assert.deepEqual(calls, ['DELETE', 'PUT', 'DELETE']);
});

test('concurrent deletion requests delete a tournament only once', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => response());
  const tournament = { id: 'delete-once', status: 'finished' };
  await Promise.all([deleteTournament(tournament), deleteTournament(tournament)]);
  assert.equal(fetch.mock.callCount(), 1);
});

test('a pending save in another tournament does not block deletion', async t => {
  let releaseSave;
  const saveGate = new Promise(resolve => { releaseSave = resolve; });
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (!options.method) return response();
    calls.push({ url, method: options.method });
    if (options.method === 'PUT') await saveGate;
    return response();
  });
  const saving = updateTournament('other-pending-save', noop);
  await deleteTournament({ id: 'independent-delete', status: 'active' });
  const deleteCall = calls.find(c => c.method === 'DELETE');
  assert.ok(deleteCall.url.endsWith('/tournaments/independent-delete.json'));
  releaseSave();
  await saving;
});

test('an update from a stale copy is re-applied on top of the newer server version', async t => {
  const node = fakeNode({ id: 'conflict', status: 'active', scores: [] });
  t.mock.method(globalThis, 'fetch', (url, options) => node.fetch(url, options));
  await getTournament('conflict');
  node.externalWrite({ id: 'conflict', status: 'active', scores: ['other device'] });
  const saved = await updateTournament('conflict', draft => { draft.scores.push('mine'); });
  assert.deepEqual(saved.scores, ['other device', 'mine']);
  assert.deepEqual(node.value.scores, ['other device', 'mine']);
});

test('opening a tournament does not write it back', async t => {
  const node = fakeNode({ id: 'read-only-open', status: 'active' });
  const fetch = t.mock.method(globalThis, 'fetch', (url, options) => node.fetch(url, options));
  await getTournament('read-only-open');
  assert.deepEqual(fetch.mock.calls.map(c => c.arguments[1]?.method), [undefined]);
});
