import React from 'react';
import { Link } from 'react-router-dom';
import { PlayerLink } from './PlayerPage.jsx';

const MAX_HOLDERS = 4;

// «13 голов» → число крупно, единица — мелко.
function splitValue(value) {
  const match = String(value).match(/^([+−-]?[\d.,]+)\s*(.*)$/);
  return match ? [match[1], match[2]] : [String(value), ''];
}

// Карточки рекордов (см. utils/records.js). Держатель-игрок — ссылка на его
// страницу; держатель-матч («Команда 3:1 Команда») показывается текстом.
export default function RecordsGrid({ records, sport, players }) {
  if (!records.length) return null;
  return (
    <div className="rc-grid">
      {records.map(record => {
        const shown = record.holders.slice(0, MAX_HOLDERS);
        const more = record.holders.length - shown.length;
        const [number, unit] = splitValue(record.value);
        return (
          <article className="rc-card" key={record.id}>
            <div className="rc-head">
              <span className="rc-ico" aria-hidden="true">{record.icon}</span>
              <div className="rc-title">{record.title}</div>
            </div>
            <div className="rc-value"><strong>{number}</strong>{unit && <span>{unit}</span>}</div>
            <div className="rc-holders" title={record.holders.join(', ')}>
              {shown.map(holder => (players?.has(holder)
                ? <PlayerLink key={holder} name={holder} sport={sport} className="rc-chip" />
                : <span key={holder} className="rc-chip plain">{holder}</span>))}
              {more > 0 && <span className="rc-chip more">+{more}</span>}
            </div>
            {record.detail && <div className="rc-detail">{record.detail}</div>}
            {record.tournaments?.length > 0 && (
              <details className="rc-sources">
                <summary>{record.tournaments.length === 1 ? 'Турнир' : `Турниры · ${record.tournaments.length}`}</summary>
                <div className="rc-sources-list">
                  {record.tournaments.map(entry => (
                    <Link key={entry.id} to={`/view/${encodeURIComponent(entry.id)}`}>
                      <span>{entry.name || 'Турнир'}</span>{entry.date && <small>{entry.date}</small>}
                    </Link>
                  ))}
                </div>
              </details>
            )}
          </article>
        );
      })}
    </div>
  );
}
