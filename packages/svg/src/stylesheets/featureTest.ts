/** One parenthesized feature test, `(min-width: 20em)` or `(1px < width <= 9px)`, as media and container queries both write it. */

import { cssUnescape, getOwn } from '@weasel-js/registry';
import { absolutePx } from '../properties/absoluteUnits';
import type { Tri } from './condition';
import { cssTokens } from './cssTokens';
import type { Feature, RangeType } from './mediaFeatures';
import { viewportUnitPx } from './viewportUnits';

type Sized = { readonly width: number; readonly height: number };

/** What a length in a feature test is of. */
interface LengthContext<E = Sized> {
  readonly env: E;
  /** How many px an `em` or a `rem` is. */
  readonly fontPx: number;
}

/** What a feature test is answered against. */
export interface FeatureContext<E> extends LengthContext<E> {
  /** The feature named `name`, lowercase and without its `min-` or `max-`; undefined for one that is not known. */
  readonly feature: (name: string) => Feature<E> | undefined;
}

type Op = '<' | '<=' | '>' | '>=' | '=';

type Tok =
  | { readonly k: 'ident'; readonly v: string }
  | { readonly k: 'num'; readonly v: number; readonly unit: string; /** Written with no dot or exponent. */ readonly integer: boolean }
  | { readonly k: 'op'; readonly v: Op }
  | { readonly k: ':' }
  | { readonly k: '/' };

const NUMERIC = /^[+-]?(?:\d*\.)?\d+(?:e[+-]?\d+)?/i;

function numberTok(text: string): Tok {
  const digits = NUMERIC.exec(text)![0];
  return {
    k: 'num', v: parseFloat(digits), unit: cssUnescape(text.slice(digits.length)).toLowerCase(), integer: /^[+-]?\d+$/.test(digits),
  };
}

/** `s` as a feature test's tokens; null where it holds one no feature test takes. */
function tokenize(s: string): Tok[] | null {
  const out: Tok[] = [];
  let opEnd = -1;
  for (const t of cssTokens(s)) {
    if (t.kind === 'ident') out.push({ k: 'ident', v: t.value.toLowerCase() });
    else if (t.kind === 'number') out.push(numberTok(t.value));
    else if (t.kind === 'delim') {
      if (t.value === '=' && opEnd === t.start) out[out.length - 1] = { k: 'op', v: s[t.start - 1] === '<' ? '<=' : '>=' };
      else if (t.value === '<' || t.value === '>') {
        out.push({ k: 'op', v: t.value });
        opEnd = t.end;
      } else if (t.value === '=') out.push({ k: 'op', v: '=' });
      else if (t.value === ':' || t.value === '/') out.push({ k: t.value });
      else return null;
    } else if (t.kind !== 'space') return null;
  }
  return out;
}

function lengthPx(v: number, unit: string, { env, fontPx }: LengthContext): number | null {
  if (unit === '') return v === 0 ? 0 : null;
  const abs = absolutePx(unit);
  if (abs != null) return v * abs;
  switch (unit) {
    case 'em': case 'rem': return v * fontPx;
    case 'ex': case 'ch': return v * fontPx / 2;
    default: {
      const vp = viewportUnitPx(unit, env);
      return vp != null ? v * vp : null;
    }
  }
}

const DPPX: Readonly<Record<string, number>> = { dppx: 1, x: 1, dpi: 1 / 96, dpcm: 2.54 / 96 };

/** A range feature's value written as `toks`, in the feature's canonical unit. */
function rangeValue(toks: readonly Tok[], type: RangeType, ctx: LengthContext): number | null {
  const [a, b, c] = toks;
  if (type === 'ratio') {
    if (toks.length === 1 && a.k === 'num' && a.unit === '' && a.v >= 0) return a.v;
    if (toks.length === 3 && a.k === 'num' && b.k === '/' && c.k === 'num' && a.unit === '' && c.unit === '' &&
      a.v >= 0 && c.v > 0) return a.v / c.v;
    return null;
  }
  if (toks.length !== 1 || a.k !== 'num') return null;
  if (type === 'length') return lengthPx(a.v, a.unit, ctx);
  if (type === 'resolution') {
    const dppx = getOwn(DPPX, a.unit);
    return dppx != null ? a.v * dppx : null;
  }
  return a.unit === '' && a.integer ? a.v : null;
}

/** Equal within a relative tolerance; an infinite value equals only itself. */
function close(a: number, b: number): boolean {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return a === b;
  return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
}

function compare(a: number, op: Op, b: number): boolean {
  switch (op) {
    case '=': return close(a, b);
    case '<': return a < b && !close(a, b);
    case '<=': return a < b || close(a, b);
    case '>': return a > b && !close(a, b);
    default: return a > b || close(a, b);
  }
}

const FLIP: Readonly<Record<Op, Op>> = { '<': '>', '<=': '>=', '>': '<', '>=': '<=', '=': '=' };

/** The contents of one `( … )` feature test. Anything that does not parse as a known feature is unknown. */
export function evaluateFeature<E extends Sized>(inner: string, ctx: FeatureContext<E>): Tri {
  const toks = tokenize(inner);
  if (!toks || toks.length === 0) return null;
  const [first, second] = toks;
  if (first.k === 'ident' && toks.length === 1) {
    const f = ctx.feature(first.v);
    if (!f) return null;
    return f.kind === 'range' ? f.get(ctx.env) !== 0 : f.get(ctx.env) !== f.off;
  }
  if (first.k === 'ident' && second?.k === ':') return evaluatePlain(first.v, toks.slice(2), ctx);
  return evaluateRange(toks, ctx);
}

/** `name: value`, where `name` can carry `min-` or `max-`. */
function evaluatePlain<E extends Sized>(name: string, value: readonly Tok[], ctx: FeatureContext<E>): Tri {
  const prefix = /^(min|max)-/.exec(name)?.[1];
  const f = ctx.feature(prefix ? name.slice(4) : name);
  if (!f) return null;
  if (f.kind === 'discrete') {
    const [word] = value;
    if (prefix || value.length !== 1 || word.k !== 'ident' || !f.values.includes(word.v)) return null;
    return f.atLeast ? f.values.indexOf(f.get(ctx.env)) >= f.values.indexOf(word.v) : f.get(ctx.env) === word.v;
  }
  const v = rangeValue(value, f.type, ctx);
  if (v == null) return null;
  return compare(f.get(ctx.env), prefix === 'min' ? '>=' : prefix === 'max' ? '<=' : '=', v);
}

/** Level-4 range syntax: `name op v`, `v op name`, or `v1 op name op v2`. */
function evaluateRange<E extends Sized>(toks: readonly Tok[], ctx: FeatureContext<E>): Tri {
  const segments: Tok[][] = [[]];
  const ops: Op[] = [];
  for (const t of toks) {
    if (t.k === 'op') { ops.push(t.v); segments.push([]); }
    else segments[segments.length - 1].push(t);
  }
  if (segments.some((s) => s.length === 0)) return null;
  const featureFor = ([t, ...rest]: readonly Tok[]): Feature<E> | undefined =>
    (rest.length === 0 && t.k === 'ident' ? ctx.feature(t.v) : undefined);

  if (ops.length === 1) {
    const [lhs, rhs] = segments;
    const left = featureFor(lhs);
    const named = left ?? featureFor(rhs);
    if (named?.kind !== 'range') return null;
    const v = rangeValue(left ? rhs : lhs, named.type, ctx);
    if (v == null) return null;
    return compare(named.get(ctx.env), left ? ops[0] : FLIP[ops[0]], v);
  }
  if (ops.length !== 2) return null;
  const f = featureFor(segments[1]);
  if (f?.kind !== 'range') return null;
  const lt = ops.every((o) => o === '<' || o === '<=');
  const gt = ops.every((o) => o === '>' || o === '>=');
  if (!lt && !gt) return null;
  const lo = rangeValue(segments[0], f.type, ctx);
  const hi = rangeValue(segments[2], f.type, ctx);
  if (lo == null || hi == null) return null;
  const x = f.get(ctx.env);
  return compare(lo, ops[0], x) && compare(x, ops[1], hi);
}
