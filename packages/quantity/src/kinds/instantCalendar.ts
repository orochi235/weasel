import {
  calendarDays, dayOf, firstWhere, gregorianOf, noon, sameYear, today,
  type CalendarDate, type CalendarDays, type Day, type GregorianDate, type Month,
} from './calendarDays';
import type { Captured } from './instantShape';

/** The fields that place a day, and those of them that place its month. */
const DATE_FIELDS = ['era', 'year', 'relatedYear', 'yearName', 'month', 'day', 'weekday'] as const;
const MONTH_FIELDS = ['era', 'year', 'relatedYear', 'yearName', 'month'] as const;
const YEAR_FIELDS = ['era', 'year', 'relatedYear', 'yearName'] as const;

/** How a display that writes a calendar other than the Gregorian finds the days its text names. */
export interface DisplayCalendar {
  /**
   * The Gregorian dates the display writes with every date field of `shown`, one run for each month its month word can
   * name (March and May for a narrow `M`), each in the order a reading takes them: from the origin's date moved to the fields shown, forward and then back, as the Gregorian reading does. A field
   * the text does not show comes from the origin's date in this calendar. Without a year shown, only dates in Gregorian
   * years `range` are tried.
   */
  daysFor(shown: Captured, origin: GregorianDate, twoDigitYear: boolean, range: readonly [number, number]): Iterable<GregorianDate>[];
}

/** Whether `own` holds each of `fields` that `shown` holds, the same. */
function agrees(own: Captured, shown: Captured, fields: readonly string[]): boolean {
  return fields.every((field) =>
    (!shown.numbers.has(field) || own.numbers.get(field) === shown.numbers.get(field))
    && (!shown.words.has(field) || own.words.get(field) === shown.words.get(field)));
}

/** A two-digit year as the year ending in it that is nearest `now`. */
export function nearestCentury(yy: number, now: number): number {
  const year = now - (now % 100) + yy;
  return year > now + 50 ? year - 100 : year <= now - 50 ? year + 100 : year;
}

/**
 * The month in `months` that stands for `name`: the one so named, else the ordinary month a leap month doubles
 * (`Sixth Monthbis` is the sixth, either Adar is Adar). Adar in a leap year is Adar II, the one its feasts fall in.
 */
function monthNamed(months: readonly Month[], name: string): Month | undefined {
  const ordinary = name.replace(/bis$/, '').replace(/^Adar I+$/, 'Adar');
  const stands = name === 'Adar' ? [name, 'Adar II'] : [name, ordinary];
  return stands.map((n) => months.find((m) => m.name === n)).find((m) => m !== undefined);
}

/** The month of `months` that the month at `index` of the origin's year falls on: the same one, else the first after
 *  it that year still has, as Reiwa 1 begins in May, else its last. */
function monthLike(months: readonly Month[], originMonths: readonly Month[], index: number): Month {
  for (const { name } of originMonths.slice(index)) {
    const same = monthNamed(months, name);
    if (same !== undefined) return same;
  }
  return months.at(-1)!;
}

/** Where a search looks: a day in its year, whether the text shows that year, and the months it stays within. */
interface Span {
  anchor: Day;
  dated: boolean;
  holds(m: Month): boolean;
}

/** The closest year that ends in `typed` within the era, measured from the present day. */
function dayInCentury(days: CalendarDays, era: string, typed: number): Day | undefined {
  const now = days.dateOf(today())!;
  if (now.era === era) {
    const near = days.dayIn(era, nearestCentury(typed, now.year));
    if (near !== undefined) return near;
  }
  const years = days.eraYears(era);
  if (years === undefined) return undefined;
  const [first, last] = years;
  const lo = Math.min(first, last);
  const hi = Math.max(first, last);
  const near = nearestCentury(typed, now.era === era ? now.year : last);
  const year = near + Math.max(Math.ceil((lo - near) / 100), Math.min(0, Math.floor((hi - near) / 100))) * 100;
  return year >= lo && year <= hi ? days.dayIn(era, year) : undefined;
}

/** The years a text's days are looked for in: the one it shows, else those of `range`. Undefined where no day is in it. */
function spanOf(
  days: CalendarDays, shown: Captured, origin: Day, o: CalendarDate, twoDigitYear: boolean, range: readonly [number, number],
): Span | undefined {
  const typed = shown.numbers.get('relatedYear') ?? (days.yearCounted() ? shown.numbers.get('year') : undefined);
  const word = shown.words.get('era');
  const era = word === undefined ? o.era : days.eraNamed(word);
  if (era === undefined) return undefined;
  if (typed !== undefined) {
    const anchor = twoDigitYear ? dayInCentury(days, era, typed) : days.dayIn(era, typed);
    if (anchor === undefined) return undefined;
    const target = days.dateOf(anchor)!;
    return { anchor, dated: true, holds: (m) => sameYear(days.dateOf(m.first), target) };
  }
  const lo = dayOf({ year: range[0], month: 1, day: 1 });
  const hi = dayOf({ year: range[1] + 1, month: 1, day: 1 });
  // A bound out of reach, which is NaN, bounds nothing: the walk ends where the dates do.
  return { anchor: origin, dated: false, holds: (m) => !(m.next <= lo) && !(m.first >= hi) };
}

/** One run of a search: the month it starts in, the day of it a date is taken from, and the only month it takes. */
interface Run {
  start: Month;
  from: Day;
  /** Undefined where the text names no month by a word, so any that shows as typed will do. */
  name: string | undefined;
}

/** The dates of one run that show as typed: forward through the months of `span`, and then back. */
function* datesOf(
  { start, from, name }: Run, span: Span, shownDay: number | undefined, days: CalendarDays,
  shows: (day: Day, fields: readonly string[]) => boolean,
): Generator<GregorianDate> {
  const { dateOf, monthOf } = days;
  const inMonth = function* (m: Month, step: 1 | -1): Generator<GregorianDate> {
    if ((name !== undefined && m.name !== name) || !shows(m.first, MONTH_FIELDS)) return;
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
  const later = (m: Month): Month | undefined => {
    if (shows(m.first, YEAR_FIELDS)) return monthOf(m.next);
    const at = dateOf(m.first)!;
    return monthOf(firstWhere(m.first, m.first + 400, (d) => !sameYear(dateOf(d), at)));
  };
  const earlier = (m: Month): Month | undefined => {
    if (shows(m.first, YEAR_FIELDS)) return monthOf(m.first - 1);
    const at = dateOf(m.first)!;
    return monthOf(firstWhere(m.first - 400, m.first, (d) => sameYear(dateOf(d), at)) - 1);
  };
  for (let m: Month | undefined = start; m !== undefined && span.holds(m); m = later(m)) yield* inMonth(m, 1);
  for (let m: Month | undefined = start; m !== undefined && span.holds(m); m = earlier(m)) yield* inMonth(m, -1);
}

/**
 * `calendar` as a display reads it: whether the display writes a day as typed comes from `readUtc`, which reads the
 * display's own text for an instant in UTC.
 */
export function calendarOf(calendar: string, readUtc: (ms: number) => Captured | undefined): DisplayCalendar {
  const days = calendarDays(calendar, readUtc);

  const daysFor: DisplayCalendar['daysFor'] = (shown, origin, twoDigitYear, range) => {
    const reads = new Map<Day, Captured | undefined>();
    const shows = (day: Day, fields: readonly string[]): boolean => {
      if (!reads.has(day)) reads.set(day, readUtc(noon(day)));
      const own = reads.get(day);
      return own !== undefined && agrees(own, shown, fields);
    };
    const originDay = dayOf(origin);
    const o = days.dateOf(originDay);
    const span = o && spanOf(days, shown, originDay, o, twoDigitYear, range);
    if (o === undefined || span === undefined) return [];

    const months = days.yearOf(span.anchor);
    const originMonths = span.dated ? days.yearOf(originDay) : months;
    const originIndex = originMonths.findIndex((m) => m.first <= originDay && originDay < m.next);
    const word = shown.words.get('month');
    const monthShown = word !== undefined || shown.numbers.has('month');
    const named = monthShown ? months.filter((m) => shows(m.first, MONTH_FIELDS)) : [];
    if (monthShown && named.length === 0 && span.dated) return [];
    const names = word === undefined ? [undefined] : span.dated ? [...new Set(named.map((m) => m.name))] : days.monthNames(word);
    const shownDay = shown.numbers.get('day');
    return names.map((name) => {
      const start = named.find((m) => name === undefined || m.name === name) ?? monthLike(months, originMonths, originIndex);
      const from = Math.max(start.first, Math.min(start.one + (shownDay ?? o.day) - 1, start.next - 1));
      return datesOf({ start, from, name }, span, shownDay, days, shows);
    });
  };

  return { daysFor };
}
