import React from 'react';
import MatchCard from './MatchCard.jsx';
import TourTabs from './TourTabs.jsx';
import { LeagueTable } from './StandingsTable.jsx';
import { calcAmericanoStandings, calcFootballDoublesStandings, orderedAmericanoRounds } from '../../utils/americano.js';
import { FOOTBALL_DOUBLES, getSportConfig } from '../../utils/sportConfig.js';

function pairName(pair) {
  return pair.join(' / ');
}

// Матч 2×2 в виде обычной карточки: пара — одна «команда», клуб пары — эмблема.
function toCardProps(match) {
  const t1 = pairName(match.pairA);
  const t2 = pairName(match.pairB);
  return {
    match: { t1, t2, score1: match.score1, score2: match.score2, played: match.played },
    playerMeta: { [t1]: match.clubA, [t2]: match.clubB },
    showClubs: Boolean(match.clubA?.club || match.clubB?.club),
  };
}

// Режим 2×2 «Американо»: партнёры меняются каждый раунд (сгенерировано
// заранее при создании турнира). В футболе зачёт парный, в теннисе — личный.
export default function AmericanoBoard({ tournament, editable, onConfirm = () => {}, onEdit = () => {}, focus = null }) {
  const cfg = getSportConfig(tournament.sport);
  const isFootballDoubles = tournament.sport === FOOTBALL_DOUBLES;
  const standings = isFootballDoubles ? calcFootballDoublesStandings(tournament) : calcAmericanoStandings(tournament);
  const isLeague = tournament.format === 'league' && cfg.doubleRoundRobinLeague;
  const rounds = orderedAmericanoRounds(tournament);
  const roundsPerLeg = rounds.length / 2;
  const roundLabel = rIdx => (isLeague
    ? `Круг ${rIdx < roundsPerLeg ? 1 : 2} · Тур ${rIdx % roundsPerLeg + 1}`
    : `Раунд ${rIdx + 1}`);
  const card = (round, mIdx) => {
    const roundIdx = tournament.rounds.indexOf(round);
    const focused = focus?.kind === 'americano' && focus.r === roundIdx && focus.m === mIdx;
    const node = (
      <MatchCard
        key={mIdx}
        variant="group"
        {...toCardProps(round.matches[mIdx])}
        sport={tournament.sport}
        editable={editable}
        onConfirm={(s1, s2) => onConfirm(roundIdx, mIdx, s1, s2)}
        onEdit={() => onEdit(roundIdx, mIdx)}
      />
    );
    return focused ? <div className="hm-focus" key={mIdx}>{node}</div> : node;
  };
  const tourList = rounds.map((round, rIdx) => ({
    key: tournament.rounds.indexOf(round),
    label: roundLabel(rIdx),
    note: round.byes?.length ? `😴 Отдыхают: ${round.byes.join(', ')}` : null,
    matches: round.matches.map((match, mIdx) => ({ key: mIdx, played: Boolean(match.played), render: () => card(round, mIdx) })),
  }));
  // Клуб пары для эмблемы в таблице.
  const pairKey = pair => pair.slice().sort((a, b) => a.localeCompare(b, 'ru')).join(' & ');
  const pairClubs = {};
  rounds.forEach(r => r.matches.forEach(m => {
    if (m.clubA?.club) pairClubs[pairKey(m.pairA)] = m.clubA;
    if (m.clubB?.club) pairClubs[pairKey(m.pairB)] = m.clubB;
  }));
  const hasPairClubs = Object.keys(pairClubs).length > 0;
  const totalMatches = rounds.reduce((n, r) => n + r.matches.length, 0);

  return (
    <div className="league-stage">
      <LeagueTable
        rows={standings}
        sport={tournament.sport}
        nameLabel={isFootballDoubles ? 'Пара' : 'Игрок'}
        title={isFootballDoubles ? 'Таблица пар' : 'Таблица'}
        subtitle={`${standings.length} ${isFootballDoubles ? 'пар' : 'игроков'} · ${totalMatches} матчей`}
        showClubs={hasPairClubs}
        metaFor={name => pairClubs[name]}
      />
      {isFootballDoubles && <div className="field-hint">Парный зачёт: победа — 3 очка, ничья — 1. Лучшая пара определяется по очкам, разнице голов и забитым голам. При полном равенстве первое место делится.</div>}
      {isLeague && <div className="field-hint">В каждом матче слева — хозяева, справа — гости. Ответные встречи проходят отдельным вторым кругом.</div>}
      {isLeague && isFootballDoubles && <div className="field-hint">Каждая пара играет со всеми парами без общих игроков. Все участники получают одинаковое число матчей.</div>}

      <TourTabs tours={tourList} />
    </div>
  );
}
