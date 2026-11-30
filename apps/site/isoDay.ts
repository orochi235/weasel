/** The UTC calendar day of an ISO timestamp, as `YYYY-MM-DD`; undefined for one that does not parse. */
export function isoDay(iso: string): string | undefined {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return undefined;
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** How long ago an ISO timestamp was: "today", "3d ago", "2w ago", then its UTC month, "Apr 2024", which does not
 *  drift as the page sits. The month is the one {@link isoDay}'s day falls in, wherever the reader is. Undefined for
 *  a timestamp that does not parse. */
export function ageOf(iso: string, now = Date.now()): string | undefined {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return undefined;
  const ms = now - t;
  const day = 24 * 60 * 60 * 1000;
  if (ms < day) return 'today';
  const days = Math.floor(ms / day);
  if (days < 7) return `${days}d ago`;
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', year: 'numeric', timeZone: 'UTC' });
}
