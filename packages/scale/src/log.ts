import { decimalsOf, domainTicks, formatNumber, proportion, tickCount, tickStep } from './linear';
import { replacedFormat } from './replacedFormat';
import { tickDecimals } from './tickFormat';
import type { ContinuousScale } from './types';
import { lerp } from '@weasel-js/geom';

/** Options for {@link logScale}. */
export interface LogScaleOptions {
  /** Both ends above zero. */
  domain: readonly [number, number];
  range: readonly [number, number];
  /** Above zero and not 1. Default 10. */
  base?: number;
}

/** A scale that maps the logarithm of a value proportionally. */
export interface LogScale extends ContinuousScale {
  readonly kind: 'log';
  readonly base: number;
  tickFormat(count?: number): (value: number) => string;
}

/** A logarithmic scale from `domain`, whose ends must both be above zero, onto `range`. */
export function logScale(opts: LogScaleOptions): LogScale {
  const base = opts.base ?? 10;
  if (!(base > 0 && base !== 1 && Number.isFinite(base))) throw new Error(`logScale: a base of ${base} takes no logarithm`);
  const [d0, d1] = opts.domain;
  if (!(d0 > 0 && d1 > 0)) throw new Error(`logScale: a domain of ${d0}..${d1} does not lie above zero`);
  if (!Number.isFinite(d0) || !Number.isFinite(d1)) throw new Error(`logScale: a domain of ${d0}..${d1} is not finite`);
  const [r0, r1] = opts.range;
  const log = (v: number) => Math.log(v) / Math.log(base);
  const l0 = log(d0);
  const l1 = log(d1);
  // Ends within a factor of two are told apart by their distance: the difference of their logarithms rounds away as
  // much of it as a logarithm's last digit holds.
  const near = Math.abs(d1 - d0) < Math.min(d0, d1);
  const nearSpan = Math.log1p((d1 - d0) / d0);
  const along = near
    ? (v: number) => {
        const x = Math.log1p((v - d0) / d0);
        return (Number.isFinite(x) ? x : Math.log(v) - Math.log(d0)) / nearSpan;
      }
    : (v: number) => (log(v) - l0) / (l1 - l0);
  const map = (v: number) => (d1 === d0 ? (r0 + r1) / 2 : lerp(r0, r1, along(v)));
  const [lo, hi] = l0 <= l1 ? [l0, l1] : [l1, l0];
  const first = Math.floor(lo + 1e-9);
  const last = Math.ceil(hi - 1e-9);
  // Each `every`th power's multiples by `steps` inside the domain, stopping once a power brings the count to `limit`.
  const roundTicks = (steps: readonly number[], every: number, limit = Infinity): number[] => {
    // Compared as values, with room for a tick's rounding but never more than a sliver of the domain: ends too near
    // for their logarithms to differ still keep a tick between them out.
    const [vlo, vhi] = d0 <= d1 ? [d0, d1] : [d1, d0];
    const out: number[] = [];
    for (let p = Math.ceil(first / every) * every; p <= last; p += every) {
      for (const m of steps) {
        const v = base === 10 ? Number(`${m}e${p}`) : m * base ** p;
        const slack = Math.min(1e-9 * v, (vhi - vlo) * 1e-9);
        // Powers deep in the subnormals can round onto one another.
        if (v >= vlo - slack && v <= vhi + slack && v !== out.at(-1)) out.push(v);
      }
      if (out.length >= limit) break;
    }
    return l0 <= l1 ? out : out.reverse();
  };
  const steps125 = base === 10 ? [1, 2, 5] : [1];
  // A domain spanning few decades gets its 2s and 5s too, so a short axis still reads; many keep every `every`th
  // power, about twice the count.
  const powerTicks = (count: number): number[] =>
    roundTicks(hi - lo < count / 2 ? steps125 : [1], Math.max(1, Math.ceil((last - first) / (2 * Math.max(1, count)))));
  // A domain holding fewer than three 1s, 2s and 5s (two powers, in another base) is nearly linear across it, and ticks
  // and reads as a linear one would.
  const linear = d0 === d1 || roundTicks(steps125, 1, 3).length < (base === 10 ? 3 : 2);
  const ticks = (count = 5): number[] => {
    const n = tickCount(count);
    return linear ? domainTicks(d0, d1, tickStep(d0, d1, n)) : powerTicks(n);
  };
  const linearFormat = (count: number) => (v: number) => formatNumber(v, tickStep(d0, d1, count));
  // Each label is as precise as its own decade, whatever the count, and another base's powers as their digits need.
  const decadeFormat = (v: number): string => {
    const decade = v >= 1 ? 0 : decimalsOf(10 ** Math.floor(Math.log10(v)));
    return formatNumber(v, 10 ** -(base === 10 ? decade : Math.max(decade, tickDecimals([v]))));
  };
  const format = linear ? linearFormat(5) : decadeFormat;
  const rangeAlong = proportion(r0, r1).along;
  return {
    kind: 'log',
    base,
    domain: [d0, d1],
    range: [r0, r1],
    position: map,
    invert(at) {
      const t = r1 === r0 ? 0 : rangeAlong(at);
      if (t === 0 || t === 1) return t === 0 ? d0 : d1;
      // A logarithm a rounding past the double range's end would turn into Infinity or 0.
      const v = near ? d0 + d0 * Math.expm1(t * nearSpan) : base ** lerp(l0, l1, t);
      return t > 0 && t < 1 ? Math.min(Math.max(d0, d1), Math.max(Math.min(d0, d1), v)) : v;
    },
    ticks,
    format,
    tickFormat(count) {
      const n = tickCount(count);
      return replacedFormat(this, format) ?? (linear ? linearFormat(n) : decadeFormat);
    },
  };
}
