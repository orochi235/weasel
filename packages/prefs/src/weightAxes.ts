import { getOwn, setOwn } from '@weasel-js/registry';
import type { PrefWeights } from '@weasel-js/prefs-schema';

/** How a {@link PrefWeights} maps to numbers: the shape `@weasel-js/animator`'s `createTarget` takes as `axes`. */
export interface PrefWeightAxes {
  readonly count: number;
  /** `<selector>.<option>` for each axis, with a numbered suffix where the joined name collides. */
  readonly names: readonly string[];
  /** `[selector, option]` for each axis: the steps of its name, so naming a selector reaches its own options and no
   *  other selector's, whatever dots either holds. */
  readonly paths: readonly (readonly [string, string])[];
  to(weights: PrefWeights): number[];
  /** The weights at `axes`. A selector whose every option is 0 is left out, as one `to` found no weights for was, so a
   *  read under them keeps that selector's own option. */
  from(axes: ArrayLike<number>): PrefWeights;
}

/**
 * The weights over `options`, each selector's listed options, as one number apiece: what an animator moves to
 * carry a read from one option to another. An option the weights leave out reads as 0, and one outside `options`
 * is dropped.
 */
export function createWeightAxes(options: Readonly<Record<string, readonly string[]>>): PrefWeightAxes {
  const pairs = Object.entries(options).flatMap(([by, of]) => of.map((option) => [by, option] as const));
  const joined = pairs.map(([by, option]) => `${by}.${option}`);
  const counts = new Map<string, number>();
  for (const name of joined) counts.set(name, (counts.get(name) ?? 0) + 1);
  const reserved = new Set([...Object.keys(options), ...joined]);
  const names = joined.map((name) => {
    if (counts.get(name) === 1 && !Object.hasOwn(options, name)) return name;
    let suffix = 1;
    while (reserved.has(`${name}#${suffix}`)) suffix++;
    const distinct = `${name}#${suffix}`;
    reserved.add(distinct);
    return distinct;
  });
  return {
    count: pairs.length,
    names,
    paths: pairs.map(([by, option]) => [by, option] as const),
    to: (weights) => pairs.map(([by, option]) => getOwn(getOwn(weights, by) ?? {}, option) ?? 0),
    from: (axes) => {
      const out: Record<string, Record<string, number>> = {};
      pairs.forEach(([by, option], i) => {
        if (!Object.hasOwn(out, by)) setOwn(out, by, {});
        setOwn(getOwn(out, by)!, option, axes[i] ?? 0);
      });
      return Object.fromEntries(Object.entries(out).filter(([, of]) => Object.values(of).some((weight) => weight !== 0)));
    },
  };
}
