import { resolvePrefUnit } from '@weasel-js/prefs';
import { prefNumberConversion } from '@weasel-js/prefs-kernel/internal';
import { endlessAt, MINUS_SIGN, present, withUnit } from '@weasel-js/quantity';
import { rangeSweep, type Sweep, valuesSweep } from '@weasel-js/ui/components/Sequence';
import { usableStops } from '@weasel-js/ui-input';
import type { ConfigNode } from './types';

/** How finely to walk a number field that declares neither `step` nor `stops`. */
export interface FieldSweepOptions {
  step?: number;
  count?: number;
}

/**
 * The values a config field's own control offers, as a sweep: a number's
 * `stops` within its range, else its `range` by its `step` (or, where it
 * declares neither, the `step` or `count` given here), and the infinity its
 * slider stops at past each `endless` end; an enum's options but its disabled
 * ones; a boolean's off and on. A number with an endless end walks discrete
 * steps, its scrubber included, since its infinity is one stop.
 */
export function fieldSweep<T>(node: ConfigNode<T>, options: FieldSweepOptions = {}): Sweep<T> {
  const ann = node.annotations;
  if (node.kind === 'boolean')
    return valuesSweep([false, true], (v) => (v ? 'on' : 'off')) as Sweep<unknown> as Sweep<T>;
  if (node.kind === 'enum') {
    const opts = (ann.options ?? []).filter((o) => !o.disabled);
    const labels = new Map(opts.map((o) => [o.value, o.label]));
    return valuesSweep(
      opts.map((o) => o.value),
      (v) => labels.get(v) ?? v,
    ) as Sweep<unknown> as Sweep<T>;
  }
  if (node.kind !== 'number')
    throw new TypeError(
      `a field sweeps when it is a number, an enum or a boolean, not ${node.kind ?? 'a value'}`,
    );
  const unit = ann.unit && resolvePrefUnit(ann.unit);
  const { toDisplay } = prefNumberConversion(
    {
      ...ann,
      default: typeof node.default === 'number' ? node.default : undefined,
    },
    unit,
  );
  const shown = ann.display ?? unit?.display;
  const label = (v: number): string => {
    const at = toDisplay(v);
    if (v === Infinity || v === -Infinity) {
      const display = shown ?? { kind: 'decimal' };
      return present(
        at,
        ann.infinity === undefined ? display : { ...display, infinity: ann.infinity },
      ).text;
    }
    const text = shown ? present(at, shown).text : String(at).replaceAll('-', MINUS_SIGN);
    return unit ? withUnit(text, unit.suffix, { space: true }) : text;
  };
  const { min, max } = ann;
  const stops = usableStops(ann.stops, min ?? -Infinity, max ?? Infinity).map((s) => s.value);
  const finite = finiteSweep(stops, label, min, max, ann.step ?? options.step, options.count);
  if (ann.endless === undefined) return finite as Sweep<unknown> as Sweep<T>;
  const ends = (sign: 1 | -1): number[] => (endlessAt(ann.endless, sign) ? [sign * Infinity] : []);
  return valuesSweep(
    [...ends(-1), ...finite.walk(), ...ends(1)],
    label,
  ) as Sweep<unknown> as Sweep<T>;
}

/** The finite values a number field's slider offers: its usable `stops`, else its range by `step` or `count`. */
function finiteSweep(
  stops: readonly number[],
  label: (v: number) => string,
  min: number | undefined,
  max: number | undefined,
  step: number | undefined,
  count: number | undefined,
): Sweep<number> {
  if (stops.length > 0) return valuesSweep(stops, label);
  if (min === undefined || max === undefined)
    throw new RangeError('a number field sweeps between its `range`; give it one');
  if (step !== undefined) return rangeSweep({ from: min, to: max, step, label });
  if (count !== undefined) return rangeSweep({ from: min, to: max, count, label });
  throw new RangeError(
    'a number field with no `step` or `stops` sweeps with a `step` or `count` given here',
  );
}
