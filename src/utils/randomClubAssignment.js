import { rarityWeight, shuffle, weightedShuffle } from './bracket.js';

// Насколько быстро «забываются» старые турниры: клуб из турнира N-лет назад
// весит RECENCY_DECAY^N от клуба из последнего турнира.
const RECENCY_DECAY = 0.8;

function normalize(value) {
  return String(value || '').trim().toLocaleLowerCase('ru-RU');
}

// История приходит от новых турниров к старым. Для каждого игрока собираем
// клуб из последнего турнира (его повторять нельзя) и «частоту» каждого клуба
// с затуханием по давности (по ней понижаем шанс, но не до нуля).
export function getClubStatsByPlayer(history, sport, defaultSport) {
  const stats = new Map();

  history
    .filter(entry => (entry.sport || defaultSport) === sport)
    .forEach(entry => {
      const meta = entry.participantMeta || entry.playerMeta || {};
      (entry.players || []).forEach(player => {
        const playerKey = normalize(player);
        const metaKey = Object.keys(meta).find(key => normalize(key) === playerKey);
        const club = normalize(metaKey ? meta[metaKey]?.club : '');

        if (!stats.has(playerKey)) stats.set(playerKey, { lastClub: club, frequency: new Map(), tournaments: 0 });
        const playerStats = stats.get(playerKey);
        if (club) {
          const weight = RECENCY_DECAY ** playerStats.tournaments;
          playerStats.frequency.set(club, (playerStats.frequency.get(club) || 0) + weight);
        }
        playerStats.tournaments += 1;
      });
    });

  return stats;
}

export function assignRandomClubs(participantRows, clubs, clubStatsByPlayer) {
  const rowOrder = shuffle(participantRows);
  const availableClubIndexes = clubs.map((_, index) => index);
  const assignments = new Map();

  function assign(rowIndex) {
    if (rowIndex === rowOrder.length) return true;

    const row = rowOrder[rowIndex];
    const playerStats = clubStatsByPlayer.get(normalize(row.name));
    const previousClub = playerStats?.lastClub;
    const timesDrawn = index => playerStats?.frequency.get(normalize(clubs[index]?.club)) || 0;
    // Клуб из прошлого турнира исключаем полностью, остальные перебираем
    // в случайном порядке, где редкие для игрока клубы чаще идут первыми.
    const candidates = weightedShuffle(availableClubIndexes, index => rarityWeight(timesDrawn(index)))
      .filter(index => !previousClub || normalize(clubs[index]?.club) !== previousClub);

    for (const clubIndex of candidates) {
      assignments.set(row.id, { ...clubs[clubIndex] });
      availableClubIndexes.splice(availableClubIndexes.indexOf(clubIndex), 1);
      if (assign(rowIndex + 1)) return assignments;
      availableClubIndexes.push(clubIndex);
      assignments.delete(row.id);
    }

    return null;
  }

  return assign(0);
}
