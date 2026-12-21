export function parseScoreInput(raw) {
  if (raw === '') return 0;
  if (!/^\d+$/.test(raw)) return NaN;

  const score = Number(raw);
  return score <= 99 ? score : NaN;
}
