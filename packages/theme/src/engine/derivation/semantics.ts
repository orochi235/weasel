import { isPlainObject, getOwn } from '@weasel-js/registry';
import { pick, type AxisChoice, type Varying } from '../../model/axes.ts';
import type { PinObject, SemanticRule } from '../../model/definition.ts';
import { refTarget } from '../../model/dtcg/resolve.ts';
import type { RawToken, TokenValue } from '../../model/dtcg/types.ts';
import { contrast, solidHex, toLch } from '../color/oklch.ts';
import { settle, type SettleContext } from '../settling/entries.ts';
import { checkProblem, ruleProblem } from '../settling/ruleShape.ts';
import type { Issue } from '../types.ts';
import { maxOf, minOf } from '@weasel-js/geom';
import { cycleOf, ThemeReferenceError } from './referenceError.ts';

export interface SemanticContext extends SettleContext {
  /** Ramp and scale tokens derived so far. */
  readonly tokens: Readonly<Record<string, RawToken>>;
  /** Ramp name → its steps, in order. */
  readonly ramps: Readonly<Record<string, readonly string[]>>;
  /** Token name → the ramp step that produced it, for each step a ramp put: no replaced step, and no name another entry put first. */
  readonly steps: ReadonlyMap<string, Position>;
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
}

/** A step of a ramp, by its index in the ramp's steps. */
export interface Position {
  readonly ramp: string;
  readonly index: number;
}

interface Env {
  readonly get: (name: string) => DerivedSemantic | undefined;
  /** The final solid color of a reference to `name`, as hex; undefined for anything else. */
  readonly solid: (name: string) => string | undefined;
  /** The ramp step a reference to `name` ends on, wherever its pin, rule, or alias leads; undefined for anything else. */
  readonly positionAt: (name: string) => Position | undefined;
  /** Whether a semantic or component of this selection is named `token`, which then takes the name from any ramp step. */
  readonly entryNamed: (token: string) => boolean;
}

const isRecord = isPlainObject;

/** What produces a name at this selection, if anything does. */
type Producer = (name: string) => { readonly value: TokenValue; readonly alpha?: number } | undefined;

/** Where a reference ends: the name holding a value that is no alias, that value, and whether every alpha on the way was opaque. */
interface Final {
  readonly name: string;
  readonly value: TokenValue;
  readonly opaque: boolean;
}

/**
 * Follow a reference to `name` through each producer's aliases to the value it ends on. Null when the chain reaches a
 * name nothing produces; undefined when it comes back to a name it passed.
 */
function finalOf(name: string, producerOf: Producer): Final | null | undefined {
  const seen = new Set<string>();
  let opaque = true;
  for (let n = name; ; ) {
    if (seen.has(n)) return undefined;
    seen.add(n);
    const t = producerOf(n);
    if (t === undefined) return null;
    // An alpha of 1 is opaque.
    if ((t.alpha ?? 1) < 1) opaque = false;
    const target = typeof t.value === 'string' ? refTarget(t.value.trim()) : null;
    if (target === null) return { name: n, value: t.value, opaque };
    n = target;
  }
}

/** A final value's solid color as hex; undefined when it is not one or something on the way was translucent. */
const solidOf = (f: Final | null | undefined): string | undefined =>
  f && f.opaque && typeof f.value === 'string' ? solidHex(f.value.trim()) : undefined;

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
    if (inProgress.has(name)) {
      throw new ThemeReferenceError(`Semantic cycle at "${name}" (${[...inProgress].join(' → ')})`, {
        kind: 'cycle',
        scope: 'semantic',
        members: cycleOf([...inProgress], name),
      });
    }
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

  // A name's producer, in the order derive writes them over each other: a pin, then a ramp or scale step, then a semantic, then a component.
  const producerOf: Producer = (n) => ctx.pinned(n) ?? getOwn(ctx.tokens, n) ?? get(n)?.token ?? ctx.component(n);
  const solid = (name: string) => solidOf(finalOf(name, producerOf));
  // A ramp step pinned to a literal keeps its own position; one pinned to an alias moves to wherever the alias ends.
  const positionAt = (name: string): Position | undefined => {
    const f = finalOf(name, producerOf);
    return f ? ctx.steps.get(f.name) : undefined;
  };
  const entryNamed = (token: string) => Object.hasOwn(rules, token) || ctx.component(token) !== undefined;
  const env: Env = { get, solid, positionAt, entryNamed };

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
    return { rule: 'ref', token: { type, value: `{${r.ref}}`, alpha: r.alpha, description } };
  }

  if ('step' in r) {
    const picked = pick(r.step, ctx.sel);
    if (!picked.ok) {
      ctx.issues.push({ kind: 'missing-axis-value', path: `semantics.${name}.step`, axis: picked.axis, value: picked.value });
      return undefined;
    }
    return atStep(name, r.ramp, (getOwn(ctx.ramps, r.ramp) ?? []).indexOf(picked.value), 'step', description, ctx, env.entryNamed);
  }

  const rampColor = (ramp: string, step: string) => env.solid(`${ramp}-${step}`);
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
    if (r.offset === 0) return atStep(name, ramp, index, 'offset', description, ctx, env.entryNamed);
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
    return atStep(name, ramp, Math.max(0, Math.min(last, target)), 'offset', description, ctx, env.entryNamed);
  }

  if ('contrast' in r) {
    for (const a of r.contrast.against) requireKnown(name, a, ctx.known);
    const steps = getOwn(ctx.ramps, r.ramp);
    if (!steps) return invalid(`no ramp "${r.ramp}"`);
    if (steps.length === 0) return invalid(`ramp "${r.ramp}" has no steps`);
    if (r.contrast.against.length === 0) return invalid('contrast needs at least one surface');
    const colors = steps.map((s) => rampColor(r.ramp, s));
    const against = r.contrast.against.map((a) => env.solid(a));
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
      if (worst(i) >= r.contrast.min) return atStep(name, r.ramp, i, 'contrast', description, ctx, env.entryNamed);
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
    return atStep(name, r.ramp, best.index, 'contrast', description, ctx, env.entryNamed);
  }

  return invalid('unrecognized rule');
}

function requireKnown(owner: string, name: string, known: (name: string) => boolean): void {
  if (!known(name)) {
    throw new ThemeReferenceError(`Semantic "${owner}" references "${name}", which is not defined`, {
      kind: 'dangling',
      scope: 'semantic',
      members: [owner],
      target: name,
    });
  }
}

/** A name's final solid color among derived tokens, as hex; null when its chain reaches a name nothing produced. */
function finalSolid(tokens: Readonly<Record<string, RawToken>>, name: string): string | null | undefined {
  const f = finalOf(name, (n) => (Object.hasOwn(tokens, n) ? tokens[n] : undefined));
  return f === null ? null : solidOf(f);
}

/**
 * The solid color, as hex, that a reference to `name` ends on among `tokens` (a derivation's, pins applied): each alias
 * followed, and an alpha below 1 anywhere on the way counting as translucent. Undefined when the chain ends on something
 * that is not a solid color, on a translucent one, or on a name `tokens` lacks. This is how derive measures contrast.
 */
export function finalSolidHex(tokens: Readonly<Record<string, RawToken>>, name: string): string | undefined {
  return finalSolid(tokens, name) ?? undefined;
}

/** Audits every semantic's `check` against final tokens, so components and pins count. Run after references are checked, so every chain ends. */
export function checkSemantics(
  rules: Readonly<Record<string, Varying<SemanticRule>>>,
  sel: AxisChoice,
  tokens: Readonly<Record<string, RawToken>>,
  known: (name: string) => boolean,
  issues: Issue[],
): void {
  // null when a name's chain reaches a name whose production failed, which was reported then.
  const solid = (name: string) => finalSolid(tokens, name);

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
  entryNamed: (token: string) => boolean,
): DerivedSemantic | undefined {
  const steps = getOwn(ctx.ramps, ramp);
  if (!steps || !Number.isInteger(index) || index < 0 || index >= steps.length) {
    ctx.issues.push({ kind: 'invalid', path: `semantics.${name}`, message: `no such step on ramp "${ramp}"` });
    return undefined;
  }
  const token = `${ramp}-${steps[index]}`;
  const at = ctx.steps.get(token);
  // A step the ramp failed to produce is reported at the ramp; one another entry produced is not this ramp's, nor one a
  // semantic or component of the name took over, as a child's does from an inherited ramp.
  const mine = at?.ramp === ramp && at.index === index;
  if (!mine && (Object.hasOwn(ctx.tokens, token) || entryNamed(token))) {
    ctx.issues.push({ kind: 'invalid', path: `semantics.${name}`, message: `"${token}" is not produced by ramp "${ramp}"` });
    return undefined;
  }
  return { rule, token: { type: 'color', value: `{${token}}`, alpha: undefined, description } };
}
