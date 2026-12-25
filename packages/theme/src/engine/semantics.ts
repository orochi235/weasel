import { isPlainObject, getOwn } from '@weasel-js/registry';
import { pick, type AxisChoice, type Varying } from '../model/axes.ts';
import type { PinObject, SemanticRule } from '../model/definition.ts';
import { refTarget } from '../model/dtcg/resolve.ts';
import type { RawToken, TokenValue } from '../model/dtcg/types.ts';
import { contrast, solidHex, toLch } from './color/oklch.ts';
import { settle, type SettleContext } from './entries.ts';
import { checkProblem, ruleProblem } from './ruleShape.ts';
import type { Issue } from './types.ts';
import { maxOf, minOf } from '@weasel-js/geom';

const MAX_DEPTH = 32;

export interface SemanticContext extends SettleContext {
  /** Ramp and scale tokens derived so far. */
  readonly tokens: Readonly<Record<string, RawToken>>;
  /** Ramp name → its steps, in order. */
  readonly ramps: Readonly<Record<string, readonly string[]>>;
  /** The pin this token gets for the selection, if one does. Rules that measure color read final colors, not generated ones. */
  readonly pinned: (name: string) => PinObject | undefined;
  /** The component this name gets for the selection, if one does. */
  readonly component: (name: string) => PinObject | undefined;
  /** Whether a name is produced, or failed to be, at this selection. An `against` name that is neither is dangling. */
  readonly known: (name: string) => boolean;
}

export interface DerivedSemantic {
  readonly token: RawToken;
  readonly rule: string;
  /** Set when the semantic ended on a ramp step. */
  readonly position?: { readonly ramp: string; readonly index: number };
}

type Position = NonNullable<DerivedSemantic['position']>;

interface Env {
  readonly get: (name: string) => DerivedSemantic | undefined;
  readonly color: (value: TokenValue | undefined) => string | undefined;
  /** The ramp step a semantic ends on once its pin applies; undefined for anything else. */
  /** The ramp step a reference to `name` ends on: the step itself, or wherever its pin or rule leads. */
  readonly positionAt: (name: string) => Position | undefined;
}

const isRecord = isPlainObject;
/** `record[key]` when `record` holds it itself, so a name like `toString` never reads `Object.prototype`. */


export function deriveSemantics(
  rules: Readonly<Record<string, Varying<SemanticRule>>>,
  ctx: SemanticContext,
): Map<string, DerivedSemantic> {
  const done = new Map<string, DerivedSemantic>();
  const failed = new Set<string>();
  const inProgress = new Set<string>();

  const get: Env['get'] = (name) => {
    if (done.has(name)) return done.get(name);
    if (failed.has(name) || !Object.hasOwn(rules, name)) return undefined;
    if (inProgress.has(name)) throw new Error(`Semantic cycle at "${name}" (${[...inProgress].join(' → ')})`);
    inProgress.add(name);
    const p = pick(rules[name], ctx.sel);
    let derived: DerivedSemantic | undefined;
    if (!p.ok) {
      ctx.issues.push({ kind: 'missing-axis-value', path: `semantics.${name}`, axis: p.axis, value: p.value });
    } else if (!isRecord(p.value)) {
      ctx.issues.push({ kind: 'invalid', path: `semantics.${name}`, message: 'expected an object' });
    } else {
      derived = deriveOne(name, p.value, ctx, env);
    }
    inProgress.delete(name);
    if (derived) done.set(name, derived);
    else failed.add(name);
    return derived;
  };

  /** A value's final solid color as hex, following references through pins; undefined for anything else. */
  const color = (value: TokenValue | undefined, depth = 0): string | undefined => {
    if (typeof value !== 'string' || depth > MAX_DEPTH) return undefined;
    const v = value.trim();
    const m = refTarget(v);
    if (m === null) return solidHex(v);
    return solid(ctx.pinned(m) ?? getOwn(ctx.tokens, m) ?? get(m)?.token ?? ctx.component(m), depth + 1);
  };
  const solid = (t: { readonly value: TokenValue; readonly alpha?: number } | undefined, depth = 0) =>
    t && t.alpha === undefined ? color(t.value, depth) : undefined;

  const rampStep = (name: string): Position | undefined => {
    if (!Object.hasOwn(ctx.tokens, name)) return undefined;
    for (const [ramp, steps] of Object.entries(ctx.ramps)) {
      const index = name.startsWith(`${ramp}-`) ? steps.indexOf(name.slice(ramp.length + 1)) : -1;
      if (index >= 0) return { ramp, index };
    }
    return undefined;
  };

  const positionAt = (name: string, depth = 0): Position | undefined => {
    if (depth > MAX_DEPTH) return undefined;
    const step = rampStep(name);
    if (step) return step;
    const follow = (v: { readonly value: TokenValue } | undefined) => {
      const target = v ? refTarget(v.value) : null;
      return target === null ? undefined : positionAt(target, depth + 1);
    };
    const pin = ctx.pinned(name);
    if (pin) return follow(pin);
    return Object.hasOwn(rules, name) ? get(name)?.position : follow(ctx.component(name));
  };
  const env: Env = { get, color, positionAt };

  for (const name of Object.keys(rules)) get(name);

  return new Map(Object.keys(rules).filter((n) => done.has(n)).map((n) => [n, done.get(n)!]));
}

const lightnessOf = (hex: string | undefined) => (hex ? toLch(hex).L : Number.NaN);

function deriveOne(name: string, r: SemanticRule, ctx: SemanticContext, env: Env): DerivedSemantic | undefined {
  const description = r.description;
  const invalid = (message: string) => {
    ctx.issues.push({ kind: 'invalid', path: `semantics.${name}`, message });
    return undefined;
  };

  const problem = ruleProblem(r as unknown as Record<string, unknown>);
  if (problem) return invalid(problem);

  if ('value' in r) {
    const value = settle(r.value, `semantics.${name}.value`, ctx);
    if (!value.ok) return undefined;
    return { rule: 'value', token: { type: r.type ?? 'unknown', value: value.value as TokenValue, alpha: undefined, description } };
  }

  if ('ref' in r) {
    const pin = ctx.pinned(r.ref);
    const type = r.type ?? (pin ? pin.type : (getOwn(ctx.tokens, r.ref)?.type ?? env.get(r.ref)?.token.type)) ?? 'unknown';
    return { rule: 'ref', position: env.positionAt(r.ref), token: { type, value: `{${r.ref}}`, alpha: r.alpha, description } };
  }

  if ('step' in r) {
    const picked = pick(r.step, ctx.sel);
    if (!picked.ok) {
      ctx.issues.push({ kind: 'missing-axis-value', path: `semantics.${name}.step`, axis: picked.axis, value: picked.value });
      return undefined;
    }
    return atStep(name, r.ramp, (getOwn(ctx.ramps, r.ramp) ?? []).indexOf(picked.value), 'step', description, ctx);
  }

  const rampColor = (ramp: string, step: string) => env.color(`{${ramp}-${step}}`);
  /** 1 when the ramp darkens toward its last step, -1 when it lightens; undefined when its ends cannot say. */
  const endsDarken = (ramp: string, steps: readonly string[]) => {
    const first = lightnessOf(rampColor(ramp, steps[0]));
    const last = lightnessOf(rampColor(ramp, steps[steps.length - 1]));
    if (Number.isNaN(first) || Number.isNaN(last) || first === last) return undefined;
    return last < first ? 1 : -1;
  };
  const noDirection = (ramp: string) => invalid(`cannot tell which end of ramp "${ramp}" is darker`);
  const darkening = (ramp: string, steps: readonly string[]) => endsDarken(ramp, steps) ?? noDirection(ramp);

  if ('from' in r) {
    requireKnown(name, r.from, ctx.known);
    const from = env.positionAt(r.from);
    if (!from) return invalid(`"${r.from}" does not end on a ramp step`);
    const { ramp, index } = from;
    const steps = getOwn(ctx.ramps, ramp)!;
    const last = steps.length - 1;
    // Zero steps lands on the source whichever way the ramp runs, so it needs no direction.
    if (r.offset === 0) return atStep(name, ramp, index, 'offset', description, ctx);
    let sign: number;
    if (r.dir === 'darker' || r.dir === 'lighter') {
      const darker = darkening(ramp, steps);
      if (darker === undefined) return undefined;
      sign = r.dir === 'darker' ? darker : -darker;
    } else {
      sign = index <= last / 2 ? 1 : -1;
    }
    const target = index + sign * r.offset;
    if (target < 0 || target > last) invalid(`offset ${r.offset} runs off ramp "${ramp}"`);
    return atStep(name, ramp, Math.max(0, Math.min(last, target)), 'offset', description, ctx);
  }

  if ('contrast' in r) {
    for (const a of r.contrast.against) requireKnown(name, a, ctx.known);
    const steps = getOwn(ctx.ramps, r.ramp);
    if (!steps) return invalid(`no ramp "${r.ramp}"`);
    if (steps.length === 0) return invalid(`ramp "${r.ramp}" has no steps`);
    if (r.contrast.against.length === 0) return invalid('contrast needs at least one surface');
    const colors = steps.map((s) => rampColor(r.ramp, s));
    const against = r.contrast.against.map((a) => env.color(`{${a}}`));
    if (colors.some((c) => !c) || against.some((hex) => !hex)) return invalid('contrast needs solid colors on both sides');
    const darker = endsDarken(r.ramp, steps);
    const L = colors.map(lightnessOf);
    // Steps all of one lightness need no direction to choose among; ends alike around a different middle do.
    if (darker === undefined && L.some((l) => l !== L[0])) return noDirection(r.ramp);
    const surfaces = against.map(lightnessOf);
    const meanL = surfaces.reduce((sum, l) => sum + l, 0) / surfaces.length;
    const last = steps.length - 1;
    const sign = Math.abs(L[last] - meanL) >= Math.abs(L[0] - meanL) ? 1 : -1;
    const lo = minOf(surfaces);
    const hi = maxOf(surfaces);
    const worst = (i: number) => minOf(against, (hex) => contrast(colors[i]!, hex!));
    /** From the first step past every surface toward one ramp end, to that end. */
    const walk = (toLast: boolean) => {
      if (darker === undefined) return [];
      const order = steps.map((_, i) => (toLast ? i : last - i));
      const past = toLast === (darker > 0) ? (l: number) => l < lo : (l: number) => l > hi;
      const start = order.findIndex((i) => past(L[i]));
      return start < 0 ? [] : order.slice(start);
    };

    // OKLCH distance picks the first direction and WCAG luminance decides passing, so they can disagree.
    const walked = [...walk(sign > 0), ...walk(sign < 0)];
    const between = steps.map((_, i) => i).filter((i) => !walked.includes(i)).sort((a, b) => worst(b) - worst(a));
    for (const i of [...walked, ...between]) {
      if (worst(i) >= r.contrast.min) return atStep(name, r.ramp, i, 'contrast', description, ctx);
    }
    let best = { index: sign > 0 ? 0 : last, ratio: -1 };
    for (const i of steps.map((_, k) => (sign > 0 ? k : last - k))) {
      const ratio = worst(i);
      if (ratio > best.ratio) best = { index: i, ratio };
    }
    ctx.issues.push({
      kind: 'contrast-unmet',
      token: name,
      min: r.contrast.min,
      against: [...r.contrast.against],
      picked: steps[best.index],
      ratio: best.ratio,
    });
    return atStep(name, r.ramp, best.index, 'contrast', description, ctx);
  }

  return invalid('unrecognized rule');
}

function requireKnown(owner: string, name: string, known: (name: string) => boolean): void {
  if (!known(name)) throw new Error(`Semantic "${owner}" references "${name}", which is not defined`);
}

/** Audits every semantic's `check` against final tokens, so components and pins count. Run after references are checked, so every chain ends. */
export function checkSemantics(
  rules: Readonly<Record<string, Varying<SemanticRule>>>,
  sel: AxisChoice,
  tokens: Readonly<Record<string, RawToken>>,
  known: (name: string) => boolean,
  issues: Issue[],
): void {
  /** A name's final solid color as hex; null when its chain reaches a name whose production failed, which was reported then. */
  const solid = (name: string): string | null | undefined => {
    for (let n = name; ; ) {
      if (!Object.hasOwn(tokens, n)) return null;
      const t = tokens[n];
      if (t.alpha !== undefined || typeof t.value !== 'string') return undefined;
      const v = t.value.trim();
      const m = refTarget(v);
      if (m === null) return solidHex(v);
      n = m;
    }
  };

  for (const name of Object.keys(rules)) {
    const p = pick(rules[name], sel);
    const check = p.ok && isRecord(p.value) ? (p.value as SemanticRule).check : undefined;
    // A malformed check was reported with its rule.
    if (!check || checkProblem(check)) continue;
    for (const a of check.against) requireKnown(name, a, known);
    if (!Object.hasOwn(tokens, name)) continue;
    const path = `semantics.${name}.check`;
    if (check.against.length === 0) {
      issues.push({ kind: 'invalid', path, message: 'check needs at least one surface' });
      continue;
    }
    const hex = solid(name);
    if (hex === null) continue;
    if (!hex) {
      issues.push({ kind: 'invalid', path, message: `"${name}" is not a solid color` });
      continue;
    }
    for (const a of check.against) {
      const other = solid(a);
      if (other === null) continue;
      if (!other) {
        issues.push({ kind: 'invalid', path, message: `"${a}" is not a solid color` });
        continue;
      }
      const ratio = contrast(hex, other);
      if (ratio < check.contrast) issues.push({ kind: 'check-failed', token: name, against: a, min: check.contrast, ratio });
    }
  }
}

export function atStep(
  name: string,
  ramp: string,
  index: number,
  rule: string,
  description: string | undefined,
  ctx: SemanticContext,
): DerivedSemantic | undefined {
  const steps = getOwn(ctx.ramps, ramp);
  if (!steps || !Number.isInteger(index) || index < 0 || index >= steps.length) {
    ctx.issues.push({ kind: 'invalid', path: `semantics.${name}`, message: `no such step on ramp "${ramp}"` });
    return undefined;
  }
  return {
    rule,
    position: { ramp, index },
    token: { type: 'color', value: `{${ramp}-${steps[index]}}`, alpha: undefined, description },
  };
}
