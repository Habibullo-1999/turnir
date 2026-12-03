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
    <div className="card" id="share-card">
      <div className="card-title">🔗 Ссылка для зрителей</div>
      <p className="share-text">Гости увидят турнир в реальном времени, но не смогут менять счёт.</p>
      <div className="share-row">
        <input readOnly value={url} className="share-url" aria-label="Ссылка для просмотра" onFocus={e => e.target.select()} />
        <button type="button" className="btn btn-secondary btn-sm" onClick={copy} aria-live="polite">
          {copied ? '✓ Скопировано' : 'Копировать'}
        </button>
        {canShare && <button type="button" className="btn btn-primary btn-sm" onClick={share}>Поделиться</button>}
      </div>
    </div>
  );
}
