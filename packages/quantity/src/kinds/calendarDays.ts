import type { Captured } from './instantShape';
import { inReach, MAX_DATE_MS, utcMs, type WallTime } from './instantZone';

const DAY_MS = 86_400_000;

/** A Gregorian day, counted in whole days from the Unix epoch. */
export type Day = number;

/** A Gregorian date, as the zone reader takes one. */
export type GregorianDate = Pick<WallTime, 'year' | 'month' | 'day'>;

/** Where a day falls in a calendar, as Intl counts it there. */
export interface CalendarDate {
  era: string;
  year: number;
  /** The month's English name, the same in every year: its number is its place in the year, which a leap month shifts. */
  month: string;
  day: number;
}

/** A month of the calendar: its name, its first day, the first day of the next, and the day its 1st is or would be. */
export interface Month {
  name: string;
  first: Day;
  next: Day;
  one: Day;
}

/** How many days' calendar dates a calendar keeps: a few searches' worth. */
const DAYS_KEPT = 4096;

/** The Gregorian years whose 1 July places each era and year of a calendar: every year near now, sparser further off. */
const SAMPLE_YEARS = [-6000, -3000, -1000, -500, -100, -1, 1, 100, 500, 1000, 1500, ...Array.from({ length: 251 }, (_, i) => 1850 + i)];
const NEAR_NOW: Day = Date.UTC(1850, 0, 1) / DAY_MS;

/** A day in every month a calendar has, its leap months included: one every 25 days for sixty years from 2000, since no
 *  month is shorter. */
export const MONTH_DAYS: readonly Day[] = Array.from({ length: 877 }, (_, i) => 10_957 + i * 25);

/** A day the display was asked of, by the calendar's count and by the display's own text. */
interface EraSample {
  era: string;
  word: string | undefined;
  year: number;
  shown: number | undefined;
  day: Day;
}

/** The days, months, and years of a calendar. Intl is the only calendar model: where a day falls comes from formatting it. */
export interface CalendarDays {
  /** Undefined for a day past a Date's reach, which has no date. */
  dateOf(day: Day): CalendarDate | undefined;
  /** The days of the month holding `day`, undefined out of reach. A month an era or year starts partway through ends
   *  there, and the next begins on a day that is not its 1st, as Showa 64 gives way to Heisei 1 on 8 January 1989. */
  monthOf(day: Day): Month | undefined;
  /** The months of the calendar year holding `day`, in order; none out of reach. */
  yearOf(day: Day): Month[];
  /** A day in `year` of `era`, undefined where the calendar has none in reach. */
  dayIn(era: string, year: number): Day | undefined;
  /** The years at the first and last days of the era, in chronological order. */
  eraYears(era: string): readonly [number, number] | undefined;
  /** The name of every month the display writes as `word`: several for a narrow `M`, March and May. */
  monthNames(word: string): readonly string[];
  /** The era the display writes as `word`. */
  eraNamed(word: string): string | undefined;
  /** Whether the display's year is the year Intl counts, or its last two digits; the Chinese count a 60-year cycle. */
  yearCounted(): boolean;
}

export const noon = (day: Day): number => {
  const start = day * DAY_MS;
  return start === MAX_DATE_MS ? start : start + DAY_MS / 2;
};

export const today = (): Day => Math.floor(Date.now() / DAY_MS);

export const dayOf = (date: GregorianDate): Day => Math.round(utcMs({ ...date, hour: 0, minute: 0, second: 0, ms: 0 }) / DAY_MS);

export function gregorianOf(day: Day): GregorianDate {
  const d = new Date(day * DAY_MS);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

/** The first day of `lo..hi` that `holds`, given that it holds from some day there to `hi`. */
export function firstWhere(lo: Day, hi: Day, holds: (day: Day) => boolean): Day {
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (holds(mid)) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

export const sameYear = (a: CalendarDate | undefined, b: CalendarDate): boolean => a?.era === b.era && a.year === b.year;
const sameMonth = (a: CalendarDate | undefined, b: CalendarDate): boolean => sameYear(a, b) && a?.month === b.month;

/** `calendar`'s days, with the eras and years a display writes read off `readUtc`, its own text for an instant in UTC. */
export function calendarDays(calendar: string, readUtc: (ms: number) => Captured | undefined): CalendarDays {
  const counted = new Intl.DateTimeFormat('en-US-u-nu-latn', { calendar, era: 'short', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
  // Some calendars take Intl hundreds of microseconds a day (the Korean one), and a search asks of a day more than once.
  const known = new Map<Day, CalendarDate>();
  const dateOf = (day: Day): CalendarDate | undefined => {
    const cached = known.get(day);
    if (cached !== undefined) return cached;
    if (!inReach(noon(day))) return undefined;
    const parts = counted.formatToParts(noon(day));
    const part = (type: string): string | undefined => parts.find((p) => p.type === type)?.value;
    const date = { era: part('era') ?? '', year: Number(part('year') ?? part('relatedYear')), month: part('month') ?? '', day: Number(part('day')) };
    if (known.size >= DAYS_KEPT) known.clear();
    known.set(day, date);
    return date;
  };
  const sample = (day: Day): EraSample => {
    const at = dateOf(day)!;
    const own = readUtc(noon(day));
    return { era: at.era, word: own?.words.get('era'), year: at.year, shown: own?.numbers.get('year'), day };
  };
  let samples: EraSample[] | undefined;
  const sampled = () => samples ??= SAMPLE_YEARS.map((year) => sample(dayOf({ year, month: 7, day: 1 })));
  let discovered: EraSample[] | undefined;
  const historical = () => discovered ??= calendar === 'japanese' ? erasBetween(sampled(), sample, dateOf) : [];
  // A year before the first is written with a minus sign the year itself does not hold. Only years near now are asked:
  // a year spelled in letters is read as one near now (Hebrew leaves out the thousands).
  let isCounted: boolean | undefined;
  const yearCounted = () => isCounted ??= sampled().every(({ shown, year, day }) =>
    day < NEAR_NOW || shown === undefined || shown === Math.abs(year) || shown === Math.abs(year) % 100);

  /** A day in `year` of `era`: estimated from the samples of that era, then moved until Intl agrees. */
  const dayIn = (era: string, year: number): Day | undefined => {
    let own = sampled().filter((s) => s.era === era);
    if (own.length === 0) own = historical().filter((s) => s.era === era);
    if (own.length === 0) return undefined;
    const first = own[0]!;
    const last = own[own.length - 1]!;
    const perYear = last.year === first.year ? 365.2425 : (last.day - first.day) / (last.year - first.year);
    const near = own.reduce((a, b) => (Math.abs(b.year - year) < Math.abs(a.year - year) ? b : a));
    let inEra = near.day;
    let day = Math.round(near.day + (year - near.year) * perYear);
    // An era ending at the edge of a Date's reach is closed in on by halves, from hundreds of thousands of years off.
    for (let tries = 0; tries < 64; tries++) {
      const at = dateOf(day);
      if (at?.era !== era) {
        // Past the era's end, before its start, or out of reach: back toward a day known to be in it.
        day = Math.round((day + inEra) / 2);
        continue;
      }
      if (at.year === year) return day;
      inEra = day;
      day += Math.round((year - at.year) * perYear);
    }
    return undefined;
  };

  const latestDay = MAX_DATE_MS / DAY_MS;
  const eraYears = (era: string): readonly [number, number] | undefined => {
    const inside = (sampled().find((s) => s.era === era) ?? historical().find((s) => s.era === era))?.day;
    if (inside === undefined) return undefined;
    const first = firstWhere(-latestDay, inside, (d) => dateOf(d)?.era === era);
    const end = firstWhere(inside, latestDay + 1, (d) => dateOf(d)?.era !== era);
    return [dateOf(first)!.year, dateOf(end - 1)!.year];
  };

  const monthOf = (day: Day): Month | undefined => {
    const at = dateOf(day);
    if (at === undefined) return undefined;
    const inIt = (d: Day): boolean => sameMonth(dateOf(d), at);
    const one = day - at.day + 1;
    const first = inIt(one) ? one : firstWhere(one + 1, day, inIt);
    let last = day;
    let x = day + 1;
    for (;;) {
      const c = dateOf(x);
      if (c === undefined || !sameMonth(c, at)) return { name: at.month, first, next: firstWhere(last + 1, x, (d) => !inIt(d)), one };
      last = x;
      x += Math.max(1, 28 - c.day);
    }
  };

  const yearOf = (day: Day): Month[] => {
    const at = dateOf(day);
    const months: Month[] = [];
    if (at === undefined) return months;
    const inYear = (d: Day): Month | undefined => (sameYear(dateOf(d), at) ? monthOf(d) : undefined);
    for (let m = inYear(day); m !== undefined; m = inYear(m.first - 1)) months.unshift(m);
    for (let m = inYear(months.at(-1)!.next); m !== undefined; m = inYear(m.next)) months.push(m);
    return months;
  };

  let named: Map<string, Set<string>> | undefined;
  const monthNames = (word: string): readonly string[] => {
    if (named === undefined) {
      named = new Map();
      for (const day of MONTH_DAYS) {
        const written = readUtc(noon(day))?.words.get('month');
        if (written !== undefined) named.set(written, (named.get(written) ?? new Set()).add(dateOf(day)!.month));
      }
    }
    return [...named.get(word) ?? []];
  };
  const eraNamed = (word: string): string | undefined =>
    (sampled().find((s) => s.word === word) ?? historical().find((s) => s.word === word))?.era;

  return { dateOf, monthOf, yearOf, dayIn, eraYears, monthNames, eraNamed, yearCounted };
}

/** Every unsampled era between the known Japanese dates, which lie in successive, nonrecurring eras. */
function erasBetween(
  samples: readonly EraSample[], sample: (day: Day) => EraSample, dateOf: CalendarDays['dateOf'],
): EraSample[] {
  const known = new Set(samples.map(({ era }) => era));
  const found: EraSample[] = [];
  for (let i = 1; i < samples.length; i++) {
    let left = samples[i - 1]!;
    const right = samples[i]!;
    while (left.era !== right.era) {
      const era = left.era;
      const day = firstWhere(left.day + 1, right.day, (at) => dateOf(at)?.era !== era);
      left = sample(day);
      if (!known.has(left.era)) {
        known.add(left.era);
        found.push(left);
      }
    }
  }
  return found;
}
