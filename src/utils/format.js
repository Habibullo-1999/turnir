const rtf = new Intl.RelativeTimeFormat('ru', { numeric: 'auto' });
const UNITS = [['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]];

// «2 часа назад», «вчера», «только что».
export function timeAgo(ts) {
  if (!ts) return null;
  const diffSec = Math.round((ts - Date.now()) / 1000);
  for (const [unit, sec] of UNITS) {
    if (Math.abs(diffSec) >= sec) return rtf.format(Math.round(diffSec / sec), unit);
  }
  return 'только что';
}

// plural(5, 'игрок', 'игрока', 'игроков') → 'игроков'
export function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}
