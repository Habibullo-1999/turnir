import React, { useState } from 'react';

export default function ShareCard({ tournamentId, tournamentName }) {
  const [copied, setCopied] = useState(false);
  const url = `${location.origin}${location.pathname}#/view/${encodeURIComponent(tournamentId)}`;
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  function copy() {
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  function share() {
    navigator.share({ title: tournamentName || 'Турнир', text: 'Следите за турниром в реальном времени', url }).catch(() => {});
  }

  return (
    <section className="gl-card share-card" id="share-card" aria-labelledby="share-title">
      <div className="gl-head">
        <span className="gl-ico" aria-hidden="true">
          <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M8.5 11.5a3.5 3.5 0 0 0 5 0l2.5-2.5a3.5 3.5 0 0 0-5-5l-1 1" />
            <path d="M11.5 8.5a3.5 3.5 0 0 0-5 0L4 11a3.5 3.5 0 0 0 5 5l1-1" />
          </svg>
        </span>
        <div className="gl-head-text">
          <h2 className="gl-title" id="share-title">Ссылка для зрителей</h2>
          <p className="gl-sub">Гости увидят турнир в реальном времени, но не смогут менять счёт.</p>
        </div>
      </div>
      <div className="share-row">
        <input readOnly value={url} className="share-url" aria-label="Ссылка для просмотра" onFocus={e => e.target.select()} />
        <div className="share-actions">
          <button type="button" className={'gl-btn copy-btn' + (copied ? ' copied' : '')} onClick={copy}>
            <span className="copy-label" data-hidden={copied} aria-hidden={copied}>Копировать</span>
            <span className="copy-label" data-hidden={!copied} aria-hidden={!copied}>✓ Скопировано</span>
          </button>
          <span className="sr-only" role="status">{copied ? 'Ссылка скопирована' : ''}</span>
          {canShare && <button type="button" className="gl-btn gl-btn-lime" onClick={share}>Поделиться</button>}
        </div>
      </div>
    </section>
  );
}
