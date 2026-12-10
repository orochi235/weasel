/** The UTC calendar day of an ISO timestamp, as `YYYY-MM-DD`; undefined for one that does not parse. */
export function isoDay(iso: string): string | undefined {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return undefined;
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** An ISO timestamp's UTC month, "Apr 2024". */
const monthOf = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'short', year: 'numeric', timeZone: 'UTC' });

/** How long ago an ISO timestamp was, counted in UTC calendar days so "today" is {@link isoDay}'s day: "today",
 *  "3d ago", "2w ago", then its UTC month, "Apr 2024", which does not drift as the page sits. A day after today's,
 *  from a clock running ahead of the reader's, is its UTC month too. Undefined for a timestamp that does not
 *  parse. */
export function ageOf(iso: string, now = Date.now()): string | undefined {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return undefined;
  const day = 24 * 60 * 60 * 1000;
  const days = Math.floor(now / day) - Math.floor(t / day);
  if (days === 0) return 'today';
  if (days < 0) return monthOf(iso);
  if (days < 7) return `${days}d ago`;
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  return monthOf(iso);
}
