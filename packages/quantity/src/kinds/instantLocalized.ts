import { remembered } from '../memo';
import type { GregorianDate } from './calendarDays';
import { nearestCentury, type DisplayCalendar } from './instantCalendar';
import { shapeOf, type Captured, type Shape } from './instantShape';
import { instantsFrom, instantsInZone, utcMs, wallOf, type WallTime } from './instantZone';

/** What an instant's text is read through: the display's own fields, zone and origin. */
export interface InstantReading {
  fields: Intl.DateTimeFormatOptions;
  iso: boolean;
  timeZone: string;
  /** Epoch milliseconds a reading takes the date fields it does not show from. */
  origin: number;
}

/** The date fields a text shows. */
interface ShownDate {
  era: number | undefined;
  year: number | undefined;
  month: number | undefined;
  day: number | undefined;
  weekdays: readonly number[] | undefined;
}

type Time = Pick<WallTime, 'hour' | 'minute' | 'second' | 'ms'>;

const shapes = new Map<string, Shape>();

/**
 * The epoch milliseconds `text` names as the display's locale writes it: an instant the display writes with every
 * field `text` shows. A field the display never shows is taken from the origin, or the nearest place after it that
 * agrees with the rest. NaN where no instant fits, or where a word in `text` leaves more than one.
 */
export function localizedMs(text: string, reading: InstantReading, locale: string): number {
  const { fields, timeZone } = reading;
  const shape = remembered(shapes, JSON.stringify([locale, fields, timeZone]), () => shapeOf(locale, fields, timeZone));
  const shown = shape?.read(text);
  const origin = wallOf(reading.origin, timeZone);
  if (shown === undefined || origin === undefined) return Number.NaN;
  const allows = monthNamed(shown.words.get('timeZoneName'), shape);
  const runs = shape.calendar === undefined
    ? shownDates(shown, shape, origin).map((date) => datesFrom(date, origin, allows))
    : calendarRuns(shown, shape, shape.calendar, origin).map((days) => allowed(days, allows));
  const found = new Set(runs.flatMap((days) => instantsOn(days, shown, shape, timeZone)));
  return found.size === 1 ? [...found][0]! : Number.NaN;
}

/** The values the word `shown` holds for a field can stand for; undefined where it holds none. */
function sensesOf(field: string, shown: Captured, shape: Shape): readonly number[] | undefined {
  const word = shown.words.get(field);
  return word === undefined ? undefined : shape.senses.get(field)?.get(word) ?? [];
}

/** The weekdays each reading of `shown` takes: beside a day of the month a weekday only checks the date, so all its
 *  senses go in one; without one it picks the date, so each is a reading of its own. */
function weekdayReadings(shown: Captured, shape: Shape): (readonly number[] | undefined)[] {
  const named = sensesOf('weekday', shown, shape);
  return named === undefined || shown.numbers.has('day') ? [named] : named.map((w) => [w]);
}

/** The dates `shown` can mean, one for each sense of a word that decides the date. */
function shownDates(shown: Captured, shape: Shape, origin: WallTime): ShownDate[] {
  const number = shown.numbers.get('month');
  const months = number === undefined ? sensesOf('month', shown, shape) ?? [undefined] : [number];
  const era = sensesOf('era', shown, shape)?.[0];
  const year = yearOf(shown.numbers.get('year'), era, shape, origin);
  const day = shown.numbers.get('day');
  return months.flatMap((month) => weekdayReadings(shown, shape).map((weekdays) => ({ era, year, month, day, weekdays })));
}

/** {@link shownDates} in a calendar other than the Gregorian, as the runs of days each can fall on. */
function calendarRuns(shown: Captured, shape: Shape, calendar: DisplayCalendar, origin: WallTime): Iterable<GregorianDate>[] {
  return weekdayReadings(shown, shape).flatMap((weekdays) =>
    calendar.daysFor(shown, origin, shape.twoDigitYear, yearsTried(origin.year)).map((days) => onWeekdays(days, weekdays)));
}

/** The dates of `days` on one of `weekdays`, or all of them where the text names none. */
function* onWeekdays(days: Iterable<GregorianDate>, weekdays: readonly number[] | undefined): Generator<GregorianDate> {
  for (const day of days) if (weekdays === undefined || weekdays.includes(weekdayOf(day))) yield day;
}

function yearOf(shown: number | undefined, era: number | undefined, shape: Shape, origin: WallTime): number | undefined {
  if (shown === undefined) return undefined;
  const year = shape.twoDigitYear ? nearestCentury(shown, new Date().getUTCFullYear()) : shown;
  // A two-digit year is one near now, which leaves no era to take from the origin.
  const bc = era === undefined ? origin.year <= 0 && !shape.twoDigitYear : era === 0;
  return bc ? 1 - year : year;
}

/** The dates of `days` in months `allows` lets through. */
function* allowed(days: Iterable<GregorianDate>, allows: (at: YearMonth) => boolean): Generator<GregorianDate> {
  for (const day of days) if (allows(day)) yield day;
}

/** The instants on the first of `days` that the display writes as `shown`: one for each hour it can mean. */
function instantsOn(days: Iterable<GregorianDate>, shown: Captured, shape: Shape, timeZone: string): number[] {
  const times = shownTimes(shown);
  const hourShown = shown.numbers.has('hour');
  const at = shown.numbers.has('second') ? instantsInZone : instantsFrom;
  const lastMinute = hourShown && !shown.numbers.has('minute') ? 59 : 0;
  const zoneName = shown.words.get('timeZoneName');
  // Another date can only help where a clock change skips the time, or where the zone's name turns within a month.
  let tries = zoneName === undefined ? 8 : 64;
  if (times.length === 0) return [];
  for (const day of days) {
    const hits: number[] = [];
    for (const time of times) {
      const instants = at({ ...day, ...time }, timeZone);
      if (!hourShown) instants.sort((a, b) => a - b);
      let hit = instants.find((ms) => shape.writes(ms, shown));
      for (let minute = 1; hit === undefined && minute <= lastMinute; minute++) {
        hit = instantsInZone({ ...day, ...time, minute }, timeZone).find((ms) => shape.writes(ms, shown));
      }
      if (hit === undefined) continue;
      if (!hourShown) return [hit];
      hits.push(hit);
    }
    if (hits.length > 0 || --tries === 0) return hits;
  }
  return [];
}

/** The times `shown` can mean: both halves of the day for an hour beside a day period, every hour where none shows. */
function shownTimes({ numbers, words }: Captured): Time[] {
  const hour = numbers.get('hour');
  const rest = { minute: numbers.get('minute') ?? 0, second: numbers.get('second') ?? 0, ms: numbers.get('fractionalSecond') ?? 0 };
  if (hour !== undefined) {
    const hours = words.has('dayPeriod') ? [hour, hour + 12] : [hour];
    return hours.filter((h) => h <= 24).map((h) => ({ hour: h % 24, ...rest }));
  }
  const untimed = !words.has('dayPeriod') && !['minute', 'second', 'fractionalSecond'].some((field) => numbers.has(field));
  return Array.from({ length: untimed ? 1 : 24 }, (_, h) => ({ hour: h, ...rest }));
}

type YearMonth = Pick<WallTime, 'year' | 'month'>;

const dayMs = (year: number, month: number, day: number): number =>
  utcMs({ year, month, day, hour: 0, minute: 0, second: 0, ms: 0 });

const weekdayOf = ({ year, month, day }: GregorianDate): number => new Date(dayMs(year, month, day)).getUTCDay();

/** Whether the zone goes by `name` at some time in a month. Any month does where no name shows. */
function monthNamed(name: string | undefined, shape: Shape): (at: YearMonth) => boolean {
  if (name === undefined) return () => true;
  return ({ year, month }) =>
    [dayMs(year, month, 1), dayMs(year, month, 15), dayMs(year, month + 1, 1)].some((ms) => shape.zoneNameAt(ms) === name);
}

/** The longest a date with its weekday can take to come round again: 29 February, over a century that skips one. */
const YEARS_AHEAD = 40;
/** How far back a zone's name is looked for. */
const FIRST_YEAR = 1900;

/** The Gregorian years a date is looked for in when the text shows no year. */
const yearsTried = (originYear: number): [number, number] =>
  [Math.min(originYear, FIRST_YEAR), Math.max(originYear, new Date().getUTCFullYear()) + YEARS_AHEAD];

/** Past any year a Date reaches. A text's year can be so long that adding one to it leaves it as it was. */
const PAST_YEARS = 300_000;

/** Every date fitting `shown` in the months `allows` lets through: from the origin's date, moved to the fields shown,
 *  forward and then back. */
function* datesFrom(shown: ShownDate, origin: WallTime, allows: (at: YearMonth) => boolean): Generator<YearMonth & { day: number }> {
  let [first, last] = shown.year === undefined ? yearsTried(origin.year) : [shown.year, shown.year];
  if (shown.year === undefined && shown.era === 0) {
    last = Math.min(last, 0);
    first = Math.min(first, last - YEARS_AHEAD);
  } else if (shown.year === undefined && shown.era === 1) {
    first = Math.max(first, 1);
  }
  const start = { year: shown.year ?? Math.max(first, Math.min(last, origin.year)), month: shown.month ?? origin.month };
  for (const step of [1, -1]) {
    let { year, month } = start;
    while (year >= first && year <= last && Math.abs(year) < PAST_YEARS) {
      if ((shown.month === undefined || shown.month === month) && allows({ year, month })) {
        yield* daysOf({ year, month }, shown, year === start.year && month === start.month ? origin.day : undefined, step);
      }
      month += step;
      if (month < 1 || month > 12) {
        year += step;
        month = step > 0 ? 1 : 12;
      }
    }
  }
}

/** The dates of one month fitting `shown`, by `step`; the start month's from `from`, clamped to its length, or the day before. */
function* daysOf({ year, month }: YearMonth, shown: ShownDate, from: number | undefined, step: number): Generator<YearMonth & { day: number }> {
  const length = new Date(dayMs(year, month + 1, 0)).getUTCDate();
  const start = from === undefined ? undefined : Math.min(shown.day ?? from, length);
  let day = step > 0 ? start ?? 1 : start === undefined ? length : start - 1;
  for (; day >= 1 && day <= length; day += step) {
    if (shown.day !== undefined && shown.day !== day) continue;
    if (shown.weekdays === undefined || shown.weekdays.includes(weekdayOf({ year, month, day }))) yield { year, month, day };
  }
}
