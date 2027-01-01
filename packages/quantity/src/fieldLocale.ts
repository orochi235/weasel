import { textOf } from './kind';
import { compact, decimal } from './kinds/plain';
import { remembered } from './memo';
import { displayKindRegistry, parseAs, partsOf } from './present';
import type { Display } from './quantity';

/** Numbers that exercise every mark a locale writes: a sign, groups, a decimal, and a magnitude suffix. */
const PROBES = [-1_234_567.891, 0.5, 1_500, -0.25, 98_765_432.1, 40_000];
const PROBE_DISPLAYS: Display[] = [decimal({ maxPlaces: 20, grouping: false }), decimal(), compact({ places: 1 })];

const settled = new Map<string, string>();
let settledAt = -1;

/**
 * The locale a number field shows and reads numbers in, given the one it is
 * asked for: `requested` itself where every probe number it writes reads back
 * as that number; else `requested` with Latin digits (`-u-nu-latn`), for a
 * numbering system the reader does not know; else `en-US`. No tag, or one
 * `Intl` refuses, is `en-US`.
 *
 * A field shows and reads through this one locale, so text it shows never
 * commits as another number: in `de-DE`, `1.500` is 1500 both ways.
 */
export function fieldLocale(requested?: string): string {
  if (requested === undefined || requested === '') return 'en-US';
  // The probes read through the registered display kinds, so a change to those voids what they settled.
  const kinds = displayKindRegistry.getVersion();
  if (kinds !== settledAt) {
    settled.clear();
    settledAt = kinds;
  }
  // A display kind the probes read through may ask for a locale itself; for one under trial, it is told the tag.
  for (let t = trial; t !== undefined; t = t.outer) if (t.requested === requested) return t.tag;
  return remembered(trial?.settled ?? settled, requested, () =>
    [requested, latinOf(requested)].find((tag) => tag !== undefined && tried(requested, tag)) ?? 'en-US');
}

/** The tag being probed for a request, while its probes run. */
interface Trial {
  requested: string;
  tag: string;
  /** The trial whose probes asked for this one. */
  outer: Trial | undefined;
  /** What its probes settled for other requests: kept no longer than the trial, since its tag may yet be refused. */
  settled: Map<string, string>;
}

/** The innermost trial running. */
let trial: Trial | undefined;

/** {@link roundTrips} of `tag` for `requested`, with `tag` the answer to a request for it from inside the probes. */
function tried(requested: string, tag: string): boolean {
  const outer = trial;
  trial = { requested, tag, outer, settled: new Map() };
  try {
    return roundTrips(tag);
  } finally {
    trial = outer;
  }
}

function latinOf(tag: string): string | undefined {
  try {
    return new Intl.Locale(tag, { numberingSystem: 'latn' }).toString();
  } catch {
    return undefined;
  }
}

/** Whether every probe shown in `locale` reads back as itself, to the places it shows. */
function roundTrips(locale: string): boolean {
  try {
    Intl.getCanonicalLocales(locale);
    return PROBE_DISPLAYS.every((d) =>
      PROBES.every((v) => {
        const text = textOf(partsOf(v, d, { locale }));
        return parseAs(text, d, { locale }) === parseAs(textOf(partsOf(v, d, { locale: 'en-US' })), d, { locale: 'en-US' });
      }),
    );
  } catch {
    return false;
  }
}
