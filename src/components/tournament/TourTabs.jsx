import React, { useState } from 'react';

// Вкладки «Предстоящие / Сыгранные».
// Предстоящие — только несыгранные матчи, по турам в порядке игры.
// Сыгранные — только сыгранные матчи, последние туры сверху.
// tours: [{ key, label, note?, matches: [{ key, played, render: () => node }] }]
export default function TourTabs({ tours }) {
  const pick = played => tours
    .map(t => ({ ...t, matches: t.matches.filter(m => m.played === played) }))
    .filter(t => t.matches.length);
  const upcoming = pick(false);
  const finished = pick(true).reverse();
  const [picked, setPicked] = useState(null);
  const tab = picked ?? (upcoming.length ? 'upcoming' : 'finished');
  const list = tab === 'upcoming' ? upcoming : finished;

  const tabs = [
    { id: 'upcoming', label: 'Предстоящие' },
    { id: 'finished', label: 'Сыгранные' },
  ];

  return (
    <div className="tt">
      <div className="tt-switch" role="tablist" aria-label="Матчи" data-tab={tab}>
        <span className="tt-thumb" aria-hidden="true" />
        {tabs.map(t => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={'tt-tab' + (tab === t.id ? ' active' : '')}
            onClick={() => setPicked(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="tt-panel" key={tab} role="tabpanel">
        {list.length === 0 ? (
          <div className="tt-empty">{tab === 'upcoming' ? 'Все матчи сыграны 🎉' : 'Сыгранных матчей пока нет'}</div>
        ) : list.map(tour => (
          <section className="tt-tour" key={tour.key} aria-label={tour.label}>
            <div className="tt-pill">{tour.label}</div>
            <div className="tt-matches">
              {tour.matches.map(m => <React.Fragment key={m.key}>{m.render()}</React.Fragment>)}
            </div>
            {tour.note && <div className="tt-note">{tour.note}</div>}
          </section>
        ))}
      </div>
    </div>
  );
}
