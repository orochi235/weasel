import type { Captured } from './instantShape';
import { utcMs, type WallTime } from './instantZone';

const DAY_MS = 86_400_000;

/** A Gregorian day, counted in whole days from the Unix epoch. */
type Day = number;

/** A Gregorian date, as the zone reader takes one. */
export type GregorianDate = Pick<WallTime, 'year' | 'month' | 'day'>;

/** Where a day falls in a calendar, as Intl counts it there. */
interface CalendarDate {
  era: string;
  year: number;
  month: string;
  day: number;
}

/** A month of the calendar: its first day, the first day of the next, and the day its 1st is or would be. */
interface Month {
  first: Day;
  next: Day;
  one: Day;
}

/** The fields that place a day, and those of them that place its month. */
const DATE_FIELDS = ['era', 'year', 'relatedYear', 'yearName', 'month', 'day', 'weekday'] as const;
const MONTH_FIELDS = ['era', 'year', 'relatedYear', 'yearName', 'month'] as const;
const YEAR_FIELDS = ['era', 'year', 'relatedYear', 'yearName'] as const;

/** How many days' calendar dates a calendar keeps: a few searches' worth. */
const DAYS_KEPT = 4096;

/** The Gregorian years whose 1 July places each era and year of a calendar: every year near now, sparser further off. */
const SAMPLE_YEARS = [-6000, -3000, -1000, -500, -100, -1, 1, 100, 500, 1000, 1500, ...Array.from({ length: 251 }, (_, i) => 1850 + i)];
const NEAR_NOW: Day = Date.UTC(1850, 0, 1) / DAY_MS;

/** How a display that writes a calendar other than the Gregorian finds the days its text names. */
export interface DisplayCalendar {
  /**
   * The Gregorian dates the display writes with every date field of `shown`, in the order a reading takes them:
   * from the origin's date moved to the fields shown, forward and then back, as the Gregorian reading does. A field
   * the text does not show comes from the origin's date in this calendar. Without a year shown, only dates in Gregorian
   * years `range` are tried.
   */
  daysFor(shown: Captured, origin: GregorianDate, twoDigitYear: boolean, range: readonly [number, number]): Iterable<GregorianDate>;
}

const dayOf = (date: GregorianDate): Day => Math.round(utcMs({ ...date, hour: 0, minute: 0, second: 0, ms: 0 }) / DAY_MS);

function gregorianOf(day: Day): GregorianDate {
  const d = new Date(day * DAY_MS);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

/** Whether `own` holds each of `fields` that `shown` holds, the same. */
function agrees(own: Captured, shown: Captured, fields: readonly string[]): boolean {
  return fields.every((field) =>
    (!shown.numbers.has(field) || own.numbers.get(field) === shown.numbers.get(field))
    && (!shown.words.has(field) || own.words.get(field) === shown.words.get(field)));
}

/** The first day of `lo..hi` that `holds`, given that it holds from some day there to `hi`. */
function firstWhere(lo: Day, hi: Day, holds: (day: Day) => boolean): Day {
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (holds(mid)) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

/** A two-digit year as the year ending in it that is nearest `now`. */
export function nearestCentury(yy: number, now: number): number {
  const year = now - (now % 100) + yy;
  return year > now + 50 ? year - 100 : year <= now - 50 ? year + 100 : year;
}

/**
 * `calendar` as a display reads it. Intl is the only calendar model: where a day falls comes from formatting it, and
 * whether the display writes it as typed from `readUtc`, which reads the display's own text for an instant in UTC.
 */
export function calendarOf(calendar: string, readUtc: (ms: number) => Captured | undefined): DisplayCalendar {
  const numeric = new Intl.DateTimeFormat('en-US-u-nu-latn', { calendar, era: 'short', year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'UTC' });
  const noon = (day: Day): number => day * DAY_MS + DAY_MS / 2;
  // Some calendars take Intl hundreds of microseconds a day (the Korean one), and a search asks of a day more than once.
  const known = new Map<Day, CalendarDate>();
  const dateOf = (day: Day): CalendarDate => {
    const cached = known.get(day);
    if (cached !== undefined) return cached;
    const parts = numeric.formatToParts(noon(day));
    const part = (type: string): string | undefined => parts.find((p) => p.type === type)?.value;
    const date = { era: part('era') ?? '', year: Number(part('year') ?? part('relatedYear')), month: part('month') ?? '', day: Number(part('day')) };
    if (known.size >= DAYS_KEPT) known.clear();
    known.set(day, date);
    return date;
  };
  const sameYear = (a: CalendarDate, b: CalendarDate): boolean => a.era === b.era && a.year === b.year;
  const sameMonth = (a: CalendarDate, b: CalendarDate): boolean => sameYear(a, b) && a.month === b.month;

  let samples: { era: string; word: string | undefined; year: number; shown: number | undefined; day: Day }[] | undefined;
  const sampled = () => samples ??= SAMPLE_YEARS.map((year) => {
    const day = dayOf({ year, month: 7, day: 1 });
    const at = dateOf(day);
    const own = readUtc(noon(day));
    return { era: at.era, word: own?.words.get('era'), year: at.year, shown: own?.numbers.get('year'), day };
  });
  // Whether the display's year is the year Intl counts, or its last two digits; the Chinese count a 60-year cycle.
  // A year before the first is written with a minus sign the year itself does not hold. Only years near now are asked:
  // a year spelled in letters is read as one near now (Hebrew leaves out the thousands).
  let counted: boolean | undefined;
  const yearCounted = () => counted ??= sampled().every(({ shown, year, day }) =>
    day < NEAR_NOW || shown === undefined || shown === Math.abs(year) || shown === Math.abs(year) % 100);

  /** A day in `year` of `era`: estimated from the samples of that era, then moved until Intl agrees. */
  const dayIn = (era: string, year: number): Day | undefined => {
    const own = sampled().filter((s) => s.era === era);
    if (own.length === 0) return undefined;
    const first = own[0]!;
    const last = own[own.length - 1]!;
    const perYear = last.year === first.year ? 365.2425 : (last.day - first.day) / (last.year - first.year);
    const near = own.reduce((a, b) => (Math.abs(b.year - year) < Math.abs(a.year - year) ? b : a));
    let inEra = near.day;
    let day = Math.round(near.day + (year - near.year) * perYear);
    for (let tries = 0; tries < 32; tries++) {
      const at = dateOf(day);
      if (at.era !== era) {
        // Past the era's end or before its start: back toward a day known to be in it.
        day = Math.round((day + inEra) / 2);
        continue;
      }
      if (at.year === year) return day;
      inEra = day;
      day += Math.round((year - at.year) * perYear);
    }
    return undefined;
  };

  /** The days of the month holding `day`. A month an era or year starts partway through ends there, and the next
   *  begins on a day that is not its 1st, as Showa 64 gives way to Heisei 1 on 8 January 1989. */
  const monthOf = (day: Day): Month => {
    const at = dateOf(day);
    const inIt = (d: Day): boolean => sameMonth(dateOf(d), at);
    const one = day - at.day + 1;
    const first = inIt(one) ? one : firstWhere(one + 1, day, inIt);
    let last = day;
    let x = day + 1;
    for (;;) {
      const c = dateOf(x);
      if (!sameMonth(c, at)) return { first, next: firstWhere(last + 1, x, (d) => !inIt(d)), one };
      last = x;
      x += Math.max(1, 28 - c.day);
    }
  };

  /** The months of the calendar year holding `day`, in order. */
  const yearOf = (day: Day): Month[] => {
    const at = dateOf(day);
    let m = monthOf(day);
    while (sameYear(dateOf(m.first - 1), at)) m = monthOf(m.first - 1);
    const months = [m];
    while (sameYear(dateOf(m.next), at)) months.push(m = monthOf(m.next));
    return months;
  };

  function* daysFor(shown: Captured, origin: GregorianDate, twoDigitYear: boolean, range: readonly [number, number]): Generator<GregorianDate> {
    const reads = new Map<Day, Captured | undefined>();
    const shows = (day: Day, fields: readonly string[]): boolean => {
      if (!reads.has(day)) reads.set(day, readUtc(noon(day)));
      const own = reads.get(day);
      return own !== undefined && agrees(own, shown, fields);
    };
    const originDay = dayOf(origin);
    const o = dateOf(originDay);
    const typed = shown.numbers.get('relatedYear') ?? (yearCounted() ? shown.numbers.get('year') : undefined);
    const eraWord = shown.words.get('era');
    const era = eraWord === undefined ? o.era : sampled().find((s) => s.word === eraWord)?.era;
    if (era === undefined) return;

    let anchor = originDay;
    let inRange: (m: Month) => boolean;
    if (typed !== undefined) {
      const year = twoDigitYear ? nearestCentury(typed, dateOf(Math.floor(Date.now() / DAY_MS)).year) : typed;
      const day = dayIn(era, year);
      if (day === undefined) return;
      anchor = day;
      const target = dateOf(day);
      inRange = (m) => sameYear(dateOf(m.first), target);
    } else {
      const lo = dayOf({ year: range[0], month: 1, day: 1 });
      const hi = dayOf({ year: range[1] + 1, month: 1, day: 1 });
      inRange = (m) => m.next > lo && m.first < hi;
    }

    const months = yearOf(anchor);
    const originMonths = typed === undefined ? months : yearOf(originDay);
    const originIndex = originMonths.findIndex((m) => m.first <= originDay && originDay < m.next);
    const monthShown = shown.numbers.has('month') || shown.words.has('month');
    const named = monthShown ? months.find((m) => shows(m.first, MONTH_FIELDS)) : undefined;
    if (monthShown && named === undefined && typed !== undefined) return;
    const start = named ?? (typed === undefined ? originMonths[originIndex]! : months[Math.min(originIndex, months.length - 1)]!);
    const shownDay = shown.numbers.get('day');
    const from = Math.max(start.first, Math.min(start.one + (shownDay ?? o.day) - 1, start.next - 1));

    const inMonth = function* (m: Month, step: 1 | -1): Generator<GregorianDate> {
      if (!shows(m.first, MONTH_FIELDS)) return;
      const isStart = m.first === start.first;
      if (shownDay !== undefined) {
        const day = m.one + shownDay - 1;
        const ahead = isStart ? (step > 0 ? day >= from : day < from) : true;
        if (day >= m.first && day < m.next && ahead && shows(day, DATE_FIELDS)) yield gregorianOf(day);
        return;
      }
      const begin = step > 0 ? (isStart ? from : m.first) : (isStart ? from : m.next) - 1;
      for (let day = begin; day >= m.first && day < m.next; day += step) if (shows(day, DATE_FIELDS)) yield gregorianOf(day);
    };
    // A month whose year the text does not show passes over the rest of that year.
    const later = (m: Month): Month => {
      if (shows(m.first, YEAR_FIELDS)) return monthOf(m.next);
      const at = dateOf(m.first);
      return monthOf(firstWhere(m.first, m.first + 400, (d) => !sameYear(dateOf(d), at)));
    };
    const earlier = (m: Month): Month => {
      if (shows(m.first, YEAR_FIELDS)) return monthOf(m.first - 1);
      const at = dateOf(m.first);
      return monthOf(firstWhere(m.first - 400, m.first, (d) => sameYear(dateOf(d), at)) - 1);
    };
    for (let m = start; inRange(m); m = later(m)) yield* inMonth(m, 1);
    for (let m = start; inRange(m); m = earlier(m)) yield* inMonth(m, -1);
  }

  return { daysFor };
}
