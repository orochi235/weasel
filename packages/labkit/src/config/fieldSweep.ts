import { resolvePrefUnit } from '@weasel-js/prefs';
import { present, withUnit } from '@weasel-js/quantity';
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
 * declares neither, the `step` or `count` given here); an enum's options but
 * its disabled ones; a boolean's off and on.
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
  const shown = ann.display ?? unit?.display;
  const label = (v: number): string => {
    const at = unit ? unit.toDisplay(v) : v;
    const text = shown ? present(at, shown).text : String(at);
    return unit ? withUnit(text, unit.suffix, { space: true }) : text;
  };
  const { min, max } = ann;
  const stops = usableStops(ann.stops, min ?? -Infinity, max ?? Infinity).map((s) => s.value);
  if (stops.length > 0) return valuesSweep(stops, label) as Sweep<unknown> as Sweep<T>;
  if (min === undefined || max === undefined)
    throw new RangeError('a number field sweeps between its `range`; give it one');
  const step = ann.step ?? options.step;
  const sweep =
    step !== undefined
      ? rangeSweep({ from: min, to: max, step, label })
      : options.count !== undefined
        ? rangeSweep({ from: min, to: max, count: options.count, label })
        : null;
  if (!sweep)
    throw new RangeError(
      'a number field with no `step` or `stops` sweeps with a `step` or `count` given here',
    );
  return sweep as Sweep<unknown> as Sweep<T>;
}
