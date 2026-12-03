import React from 'react';
import { calcStandings } from '../../utils/groups.js';
import { getSportConfig } from '../../utils/sportConfig.js';
import { Crest } from './MatchCard.jsx';

export default function StandingsTable({ group, advanceCount = 0, sport, playerMeta, title, subtitle }) {
  return (
    <LeagueTable
      rows={calcStandings(group)}
      sport={sport}
      playerMeta={playerMeta}
      advanceCount={advanceCount}
      title={title}
      subtitle={subtitle}
    />
  );
}

// Таблица в стиле «стеклянной» карточки: эмблема, корона лидера, цветные цифры.
// rows: { name, played, w, d, l, gf|pf, ga|pa, diff, pts }
export function LeagueTable({ rows, sport, playerMeta, showClubs, advanceCount = 0, title, subtitle, nameLabel = 'Игрок', metaFor }) {
  const cfg = getSportConfig(sport);
  const clubs = showClubs ?? cfg.hasClub;
  const leaderPts = rows[0]?.pts;
  const anyPlayed = rows.some(r => r.played > 0);

  return (
    <div className="lt-card">
      {(title || subtitle) && (
        <div className="lt-head">
          {title && <div className="lt-title">{title}</div>}
          {subtitle && <div className="lt-sub">{subtitle}</div>}
        </div>
      )}
      <div className="lt-scroll">
        <table className="lt-table">
          <colgroup>
            <col className="lt-c-pos" /><col />
            <col className="lt-c-n" /><col className="lt-c-n" />{cfg.hasDraws && <col className="lt-c-n" />}<col className="lt-c-n" />
            <col className="lt-c-goals" /><col className="lt-c-diff" /><col className="lt-c-n" />
          </colgroup>
          <thead>
            <tr>
              <th>#</th>
              <th className="lt-name-h">{nameLabel}</th>
              <th title="Матчи">М</th>
              <th title="Победы">В</th>
              {cfg.hasDraws && <th title="Ничьи">Н</th>}
              <th title="Поражения">П</th>
              <th title={cfg.diffLabel}>{cfg.diffLabel[0]}</th>
              <th title="Разница">±</th>
              <th title="Очки">О</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => {
              const isLeader = anyPlayed && row.pts === leaderPts;
              const advancing = advanceCount > 0 && i < advanceCount;
              const meta = metaFor ? metaFor(row.name) : playerMeta?.[row.name];
              const forG = row.gf ?? row.pf ?? 0;
              const agG = row.ga ?? row.pa ?? 0;
              return (
                <tr key={row.name} className={(isLeader ? 'leader' : '') + (advancing ? ' advancing' : '')}>
                  <td className="lt-pos">
                    {isLeader ? <svg className="lt-crown" viewBox="0 0 24 16" role="img" aria-label="Лидер"><path d="M2 4l5 5 5-8 5 8 5-5-2 11H4z" fill="currentColor" /></svg> : i + 1}
                  </td>
                  <td className="lt-name"><div className="lt-name-in">
                    <Crest name={row.name} meta={meta} showClub={clubs} tiny />
                    <span className="lt-name-text" title={row.name}>{row.name}</span>
                  </div></td>
                  <td>{row.played}</td>
                  <td className={row.w > 0 ? 'lt-w' : 'lt-zero'}>{row.w}</td>
                  {cfg.hasDraws && <td className={row.d > 0 ? '' : 'lt-zero'}>{row.d}</td>}
                  <td className={row.l > 0 ? 'lt-l' : 'lt-zero'}>{row.l}</td>
                  <td className="lt-goals">{forG}:{agG}</td>
                  <td className={row.diff < 0 ? 'lt-l' : row.diff === 0 ? 'lt-zero' : ''}>{row.diff > 0 ? '+' : ''}{row.diff}</td>
                  <td className="lt-pts">{row.pts}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
