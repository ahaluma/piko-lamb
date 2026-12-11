/**
 * Daily play time per child: { days: { 'YYYY-MM-DD': seconds } }.
 * Days are local dates. Only the last 30 days are kept.
 */
export function today(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addSeconds(record, seconds, now = new Date()) {
  const days = { ...(record?.days ?? {}) };
  const key = today(now);
  days[key] = (days[key] ?? 0) + seconds;
  const keys = Object.keys(days).sort();
  while (keys.length > 30) delete days[keys.shift()];
  return { days };
}

export function secondsToday(record, now = new Date()) {
  return record?.days?.[today(now)] ?? 0;
}

export function isTimeUp(record, dailyMinutes, now = new Date()) {
  return secondsToday(record, now) >= dailyMinutes * 60;
}

/** Minutes per day for the last `n` days, oldest first: [{ day, minutes }]. */
export function lastDays(record, n = 7, now = new Date()) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const key = today(d);
    out.push({ day: key, minutes: Math.round((record?.days?.[key] ?? 0) / 60) });
  }
  return out;
}
