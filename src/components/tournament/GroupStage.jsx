import React from 'react';
import StandingsTable from './StandingsTable.jsx';
import MatchCard from './MatchCard.jsx';
import GroupRearrange from './GroupRearrange.jsx';
import TourTabs from './TourTabs.jsx';
import { plural } from '../../utils/format.js';
import { computeGroupTours, computeLeagueTours } from '../../utils/groups.js';
import { hasGroupsStarted } from '../../utils/manualRearrange.js';
import { getSportConfig } from '../../utils/sportConfig.js';

export default function GroupStage({ tournament, editable, onConfirmMatch, onEditMatch, onAdvance, onMovePlayer }) {
  const cfg = getSportConfig(tournament.sport);
  const participantMeta = tournament.participantMeta || tournament.playerMeta;
  const isLeague = tournament.format === 'league';
  const isDoubleLeague = isLeague && cfg.doubleRoundRobinLeague;
  const advanceCount = tournament.format === 'group+playoff'
    ? Math.min(2, Math.floor(tournament.groups[0].players.length / 2) + 1)
    : 0;
  const allGroupsDone = tournament.groups.every(g => g.matches.every(m => m.played));
  const showAdvance = tournament.format === 'group+playoff' && allGroupsDone && !tournament.rounds?.length;
  const canRearrange = editable && !isLeague && !hasGroupsStarted(tournament.groups);

  return (
    <div className="league-stage" id="group-section">
      {showAdvance && editable && (
        <div className="stage-head">
          <button className="btn btn-secondary" onClick={onAdvance}>⚡ К плей-офф</button>
        </div>
      )}

      {canRearrange && <GroupRearrange groups={tournament.groups} onMove={onMovePlayer} />}

      <div id="groups-container">
        {tournament.groups.map((group, gIdx) => {
          const tours = isDoubleLeague ? computeLeagueTours(group) : computeGroupTours(group);
          const card = mIdx => (
            <MatchCard
              key={mIdx}
              variant="group"
              match={group.matches[mIdx]}
              playerMeta={participantMeta}
              sport={tournament.sport}
              editable={editable}
              onConfirm={(s1, s2) => onConfirmMatch(gIdx, mIdx, s1, s2)}
              onEdit={() => onEditMatch(gIdx, mIdx)}
            />
          );
          const tourList = tours.map((matchIndices, tIdx) => ({
            key: tIdx,
            label: `Тур ${tIdx + 1}`,
            matches: matchIndices.map(mIdx => ({ key: mIdx, played: Boolean(group.matches[mIdx].played), render: () => card(mIdx) })),
          }));
          const n = group.players.length;
          return (
            <div className="group-block" key={group.name + gIdx}>
              <StandingsTable
                group={group}
                advanceCount={advanceCount}
                sport={tournament.sport}
                playerMeta={participantMeta}
                title={isLeague ? 'Лига' : group.name}
                subtitle={`${n} ${plural(n, 'участник', 'участника', 'участников')} · ${group.matches.length} ${plural(group.matches.length, 'матч', 'матча', 'матчей')}`}
              />
              <TourTabs tours={tourList} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
