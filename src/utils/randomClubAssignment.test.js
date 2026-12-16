import test from 'node:test';
import assert from 'node:assert/strict';
import { assignRandomClubs, getClubStatsByPlayer } from './randomClubAssignment.js';

const clubs = ['Реал', 'Барса', 'Бавария', 'Милан'].map(club => ({ club }));
const tournamentWith = club => ({ sport: 'football', players: ['Али'], participantMeta: { Али: { club } } });

// История от новых к старым: последний раз — Милан, до этого много раз Реал.
const history = [tournamentWith('Милан'), tournamentWith('Реал'), tournamentWith('Реал'), tournamentWith('Реал'), tournamentWith('Барса')];

test('never repeats the club from the last tournament', () => {
  const stats = getClubStatsByPlayer(history, 'football', 'football');
  for (let i = 0; i < 500; i++) {
    const result = assignRandomClubs([{ id: 1, name: 'Али' }], clubs, stats);
    assert.notEqual(result.get(1).club, 'Милан');
  }
});

test('frequent clubs drop less often but always keep a chance', () => {
  const stats = getClubStatsByPlayer(history, 'football', 'football');
  const counts = { Реал: 0, Барса: 0, Бавария: 0 };
  for (let i = 0; i < 6000; i++) counts[assignRandomClubs([{ id: 1, name: 'Али' }], clubs, stats).get(1).club]++;
  assert.ok(counts.Реал > 0, 'Реал всё ещё может выпасть');
  assert.ok(counts.Реал < counts.Барса, 'частый Реал выпадает реже, чем Барса');
  assert.ok(counts.Барса < counts.Бавария, 'Бавария (ни разу) выпадает чаще всех');
});
