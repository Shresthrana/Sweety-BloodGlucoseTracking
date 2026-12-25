/** Today's date (YYYY-MM-DD) in the user's time zone. Falls back to UTC. */
export function today(timeZone) {
  const format = (tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());
  try {
    return format(timeZone || 'UTC');
  } catch {
    return format('UTC');
  }
}

export function isValidDate(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(date) && date >= '1900-01-01';
}

export function reportRanges(date) {
  const [year, month] = date.split('-').map(Number);
  // Day 0 of a month is the last day of the month before it
  const previousEnd = new Date(Date.UTC(year, month - 1, 0)).toISOString().slice(0, 10);
  return {
    daily: { from: date, to: date },
    monthToDate: { from: `${date.slice(0, 8)}01`, to: date },
    previousMonth: { from: `${previousEnd.slice(0, 8)}01`, to: previousEnd },
  };
}
