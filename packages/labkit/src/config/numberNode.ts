import type { PrefNumberScale, PrefNumberUnit } from '@weasel-js/prefs';
import type { Display, InfinityText } from '@weasel-js/quantity';
import { BaseNode } from './baseNode';

/** `unit` with `suffix` in place of its own: a copy of its fields on its own prototype, so a unit class's
 *  `toDisplay` and `fromDisplay` come along, as a spread would lose them. */
function withSuffix(unit: PrefNumberUnit, suffix: string): PrefNumberUnit {
  return Object.assign(
    Object.create(Object.getPrototypeOf(unit) as object | null) as PrefNumberUnit,
    unit,
    {
      suffix,
    },
  );
}

/** A numeric leaf, built by `f.number`. `T` takes `undefined` once the leaf is {@link NumberNode.clearable}. */
export class NumberNode<T extends number | undefined = number> extends BaseNode<T> {
  readonly kind = 'number';

  /** Bound the value. A number with both bounds renders as a slider. */
  range(min: number, max: number): this {
    return this.ann(checkedBounds('range', min, max));
  }

  /** Bound the value from below only. The row stays a typed field. */
  min(min: number): this {
    return this.ann({ min: checkedBounds('min', min, this.annotations.max).min });
  }

  /** Bound the value from above only. The row stays a typed field. */
  max(max: number): this {
    return this.ann({ max: checkedBounds('max', this.annotations.min, max).max });
  }

  /** Let the value be unset: emptying the field writes `undefined`, and an unset value draws as an empty field
   *  showing the {@link NumberNode.placeholder}. Without it an emptied field puts its value back. */
  clearable(): NumberNode<T | undefined> {
    return this.ann({ clearable: true }) as NumberNode<T | undefined>;
  }

  /** What an empty field shows: what an unset value stands for. */
  placeholder(placeholder: string): this {
    return this.ann({ placeholder });
  }

  /** The increment the slider, the arrow keys and the field's stepper move by, in the stored unit: finite and
   *  above 0. */
  step(step: number): this {
    return this.ann({ step: checkedStep(step) });
  }

  /** The unit shown after the value, as the unit catalog writes it — `'px'`, `'ms'`, `'°'`: the `suffix` of the
   *  leaf's `unit`, which is `{ scale: 1 }` where `.unit` gave none, so the stored value stays the shown one. A
   *  field also reads the suffix typed after a number. Last said wins between this and `.unit`'s own `suffix`. */
  suffix(suffix: string): this {
    const { unit } = this.annotations;
    return this.ann({ unit: unit ? withSuffix(unit, suffix) : { scale: 1, suffix } });
  }

  /** Show, speak and read the value through a display — `compact()` reads
   *  `2.00M`. Presentation only: the stored value stays a plain number. */
  display(display: Display): this {
    return this.ann({ display });
  }

  /**
   * Store the value in one unit and edit it in another — radians stored,
   * degrees typed. `min`, `max` and `step` are declared in the stored unit
   * alongside the value, and convert with it. A unit is data where the
   * conversion is linear, `{ suffix: '°', scale: Math.PI / 180 }`, which
   * `prefUnit` builds from a `UnitSystem`, and a pair of functions where it
   * is not.
   */
  unit(unit: PrefNumberUnit): this {
    const said = this.annotations.unit?.suffix;
    return this.ann({
      unit: unit.suffix === undefined && said !== undefined ? withSuffix(unit, said) : unit,
    });
  }

  /**
   * Add a stop for infinity one step past the top of the range: it stores
   * `Infinity` and reads `word` — `.range(0, 5000).endless('never')` — and
   * every value up to `max` stays reachable. `at: 'min'` adds it below the
   * bottom instead, as `-Infinity`; `'both'` does both.
   */
  endless(word?: InfinityText, at: 'min' | 'max' | 'both' = 'max'): this {
    return this.ann(word === undefined ? { endless: at } : { endless: at, infinity: word });
  }

  /** Values the slider's drag catches on, declared in the stored unit like
   *  `range` — `.range(-1, 1).stops([0])`. Each is drawn on the track; a drag
   *  passing near one lands on it unless alt is held, and a key step crossing
   *  one stops there. */
  stops(stops: readonly number[]): this {
    return this.ann({ stops });
  }

  /**
   * Space the slider's track some other way than linearly: `'log'` for a
   * range above zero, `'sqrt'`, or a `{ to, from }` pair. A segment count
   * where 1–100 matters most, `f.number(16).range(1, 1000).step(1).scale('log')`,
   * gives 1–10, 10–100 and 100–1000 a third of the track each. Only the track
   * moves: the typed value, `step`, `stops`, the arrow keys and the stored
   * value stay in the value's own units, where `.unit` changes them.
   */
  scale(scale: PrefNumberScale): this {
    return this.ann({ scale });
  }

  /** Force a slider even without both bounds. */
  slider(): this {
    return this.ann({ control: 'slider' });
  }

  /** Force a typed input even when both bounds are set. */
  input(): this {
    return this.ann({ control: 'input' });
  }
}

/** `min` and `max` as given, after throwing on a bound that is not a finite number or a `min` above `max`. */
export function checkedBounds<Min extends number | undefined, Max extends number | undefined>(
  call: 'range' | 'min' | 'max',
  min: Min,
  max: Max,
  builder = 'number',
): { min: Min; max: Max } {
  for (const bound of [min, max]) {
    if (bound !== undefined && !Number.isFinite(bound)) {
      throw new Error(
        `labkit: f.${builder}().${call}() was given ${String(bound)}; a bound must be a finite number.`,
      );
    }
  }
  if (min !== undefined && max !== undefined && min > max) {
    throw new Error(
      `labkit: f.${builder}().${call}() leaves min ${min} above max ${max}; swap them.`,
    );
  }
  return { min, max };
}

/** `step` as given, after throwing on one that is not a finite number above 0. */
export function checkedStep(step: number, builder = 'number'): number {
  if (!(Number.isFinite(step) && step > 0)) {
    throw new Error(
      `labkit: f.${builder}().step() was given ${String(step)}; a step must be a finite number above 0.`,
    );
  }
  return step;
}
