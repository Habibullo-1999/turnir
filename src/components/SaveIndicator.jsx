import React, { useEffect, useState } from 'react';

export default function SaveIndicator({ status, error }) {
  // Запоминаем момент сохранения, а не время последней перерисовки.
  const [savedAt, setSavedAt] = useState(null);
  useEffect(() => {
    if (status === 'saved') setSavedAt(new Date());
  }, [status]);

  if (!status || status === 'idle') return null;
  if (status === 'saving') {
    return <div className="save-indicator" role="status"><span className="spinner-sm" aria-hidden="true" />Сохранение…</div>;
  }
  if (status === 'error') {
    return (
      <div className="save-indicator error" role="alert" title={error || undefined}>
        ⚠️ Не сохранено — повторим при следующем изменении. Проверьте соединение.
      </div>
    );
  }
  const time = (savedAt || new Date()).toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' });
  return <div className="save-indicator saved" role="status">✓ Сохранено в {time}</div>;
}
