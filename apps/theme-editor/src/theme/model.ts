import { deepEqual, getOwn, isPlainObject, setOwn } from '@weasel-js/registry';
import { isByAxis, parseTokenValue, type AxisChoice, type AxisDefs, type PinValue, type Theme, type ThemeDefinition, type TokenValue, type Varying } from '@weasel-js/theme';
import {
  bakeChain,
  declaredSteps,
  foldChain,
  mergeChain,
  refTarget,
  ruleProblem,
  stepKey,
  type DeriveResult,
  type Lookup,
  type RampDef,
  type ScaleDef,
  type SemanticRule,
} from '@weasel-js/theme/engine';

export type LayerId = 'seeds' | 'ramps' | 'scales' | 'semantics' | 'components' | 'pins';

export const LAYERS: readonly { readonly id: LayerId; readonly label: string }[] = [
  { id: 'seeds', label: 'Seeds' },
  { id: 'ramps', label: 'Ramps' },
  { id: 'scales', label: 'Scales' },
  { id: 'semantics', label: 'Semantics' },
  { id: 'components', label: 'Components' },
  { id: 'pins', label: 'Pins' },
];

export interface LayerCount {
  readonly count: number;
  readonly pinned: number;
}

export interface Counts {
  readonly overridden: number;
  readonly total: number;
  readonly layers: Readonly<Record<LayerId, LayerCount>>;
}

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

/** Tokens the definition's own entries produce, in definition order, with steps read in `merged`, the definition with
 *  what it extends. What it inherits is not its own. */
export function ownTokenNames(def: ThemeDefinition, merged: ThemeDefinition): string[] {
  const names = new Set<string>();
  for (const layer of [def.ramps, def.scales]) {
    for (const [name, entry] of Object.entries(layer ?? {})) for (const step of declaredSteps(entry, merged)) names.add(`${name}-${step}`);
  }
  for (const layer of [def.semantics, def.components, def.pins]) for (const name of Object.keys(layer ?? {})) names.add(name);
  return [...names];
}

/** A pin that fails at this selection (a `by` missing its value, an unknown seed) leaves no token, or leaves the rule's. */
export const pinApplies = (result: DeriveResult, name: string): boolean =>
  getOwn(result.provenance, name)?.pinned === true || getOwn(result.provenance, name)?.layer === 'pins';

/** Whether the definition's own pin on `name` is what applies at `selection`: it has a leaf there and the pin applies.
 *  A by-axis pin missing this selection's branch takes the parent's there, which is not the definition's own. */
export const ownPinAt = (def: ThemeDefinition, result: DeriveResult, name: string, selection: AxisChoice): boolean =>
  leafAt(getOwn(def.pins ?? {}, name), selection) !== undefined && pinApplies(result, name);

/** The page a jump to `token` opens: Pins for a pin of the definition's own, and for an inherited pin over no generated token,
 *  as that page lists them; otherwise the layer that produced it, where an inherited pin shows beside what it overrides. */
export function jumpLayerFor(def: ThemeDefinition, result: DeriveResult, token: string, selection: AxisChoice): LayerId {
  if (ownPinAt(def, result, token, selection)) return 'pins';
  return getOwn(result.provenance, token)?.layer ?? 'pins';
}

/** The tokens `layer`'s page lists, in definition order: every seed with a value at `selection`, as `seeds.<name>`;
 *  each pin of the definition's own that applies, then each inherited pin that is a token by itself; and for the rest, each token of the whole chain that `layer`
 *  produced, since a page lists what the theme inherits beside what it owns. */
export function layerNames(layer: LayerId, def: ThemeDefinition, result: DeriveResult, selection: AxisChoice, merged: ThemeDefinition): string[] {
  if (layer === 'seeds') {
    return Object.entries(def.seeds ?? {}).flatMap(([name, v]) => {
      const leaf = leafAt(v, selection);
      return typeof leaf === 'string' || typeof leaf === 'number' ? [`seeds.${name}`] : [];
    });
  }
  if (layer === 'pins') {
    const own = Object.keys(def.pins ?? {}).filter((n) => ownPinAt(def, result, n, selection));
    // An inherited pin over a generated token shows on the page that generates it; one over nothing has only this page.
    const inherited = Object.keys(merged.pins ?? {}).filter(
      (n) => !ownPinAt(def, result, n, selection) && getOwn(result.tokens, n) && getOwn(result.provenance, n)?.layer === 'pins',
    );
    return [...own, ...inherited];
  }
  return ownTokenNames(merged, merged).filter((n) => getOwn(result.tokens, n) && getOwn(result.provenance, n)?.layer === layer);
}

/** Each layer counts what its page lists ({@link layerNames}); the total counts each of the definition's own tokens
 *  once, and how many of them a pin overrides. */
export function countTokens(def: ThemeDefinition, result: DeriveResult, merged: ThemeDefinition, selection: AxisChoice): Counts {
  const pinnedOf = (names: readonly string[]) => names.filter((n) => getOwn(result.provenance, n)?.pinned).length;
  const layers = Object.fromEntries(
    LAYERS.map(({ id }) => {
      const names = layerNames(id, def, result, selection, merged);
      return [id, { count: names.length, pinned: id === 'seeds' ? 0 : pinnedOf(names) }];
    }),
  ) as Record<LayerId, LayerCount>;
  const own = ownTokenNames(def, merged).filter((n) => getOwn(result.provenance, n));
  return { overridden: pinnedOf(own), total: own.length, layers };
}

/** The draft as the runtime takes it, every theme it extends baked the same way. `name` scopes the rule `applyTheme` writes. */
export function runtimeTheme(def: ThemeDefinition, lookup: Lookup, name: string = def.name): Theme {
  const chain = bakeChain(def, lookup);
  return chain.reduce<Theme | null>(
    (parent, baked, i) => ({
      name: i === chain.length - 1 ? name : baked.name,
      extends: parent,
      axes: baked.axes,
      tokens: baked.tokens,
      ...(baked.ramps !== undefined ? { ramps: baked.ramps } : {}),
      ...(baked.tints !== undefined ? { tints: baked.tints } : {}),
    }),
    null,
  )!;
}

const asNumber = (raw: string): number | null => (raw.trim() !== '' && Number.isFinite(Number(raw)) ? Number(raw) : null);

/** Text typed over `previous`, kept a number when `previous` was one: `4` edited to `8` stays a number, not `'8'`, and
 *  a field cleared over a number keeps it rather than turning it into `''`. */
export const keepNumberness = (raw: string, previous: unknown): string | number =>
  typeof previous !== 'number' ? raw : raw.trim() === '' ? previous : (asNumber(raw) ?? raw);

/** The DTCG type `value` is spelled in as text: `type`, unless that has no spelling for the list `value` is, when four
 *  numbers read as an ease and any other list as a font stack, so editing the text keeps it a list. */
export function textTypeOf(type: unknown, value: unknown): string {
  const t = typeof type === 'string' ? type : 'string';
  if (!Array.isArray(value) || t === 'cubicBezier' || t === 'fontFamily') return t;
  return value.length === 4 && value.every((x) => typeof x === 'number') ? 'cubicBezier' : 'fontFamily';
}

/** A list's numeric items as numbers, for a `number` token holding a list. */
const numbersIn = (v: TokenValue): TokenValue => (Array.isArray(v) ? v.map((x) => (typeof x === 'string' ? (asNumber(x) ?? x) : x)) : v);

/** Text typed over `previous`, a value of DTCG `type`, in the shape a definition stores: a number stays one, a list
 *  one in the spelling {@link textTypeOf} gives it, its items numbers on a `number` token. */
export function tokenValueFromText(type: string | undefined, raw: string, previous: unknown): TokenValue {
  if (typeof previous === 'number') return keepNumberness(raw, previous);
  if (Array.isArray(previous)) {
    const list = parseTokenValue(textTypeOf(type, previous), raw);
    return type === 'number' ? numbersIn(list) : list;
  }
  return type === 'number' ? (asNumber(raw) ?? raw) : parseTokenValue(textTypeOf(type, previous), raw);
}

function withEntry<T>(record: Readonly<Record<string, T>> | undefined, key: string, value: T): Record<string, T> {
  return { ...record, [key]: value };
}

/** The leaf `v` holds at `selection`, or undefined when a `by` there has no branch for it. */
export function leafAt<T>(v: Varying<T> | undefined, selection: AxisChoice): T | undefined {
  let cur: unknown = v;
  while (isByAxis(cur)) {
    const key = getOwn(selection, cur.by);
    if (key === undefined || key === 'by' || !Object.hasOwn(cur, key)) return undefined;
    cur = cur[key];
  }
  return cur as T | undefined;
}

/** Whether `selection` names a value for every `by` on its path through `v`, so {@link writeAt} and {@link clearAt}
 *  can edit it. One varying by an axis the theme does not declare is not, and applies at no selection. */
export function reachableAt(v: unknown, selection: AxisChoice): boolean {
  let cur = v;
  while (isByAxis(cur)) {
    const key = getOwn(selection, cur.by);
    if (key === undefined || key === 'by') return false;
    if (!Object.hasOwn(cur, key)) return true;
    cur = (cur as Record<string, unknown>)[key];
  }
  return true;
}

/** `v` without the branch on `selection`'s path that varies by an axis `selection` names no value for, which no selection
 *  reaches; every other branch kept. Undefined when nothing is left, and `v` itself where its path is reachable. */
export function withoutUnreachableAt<T>(v: Varying<T> | undefined, selection: AxisChoice): Varying<T> | undefined {
  if (!isByAxis(v)) return v;
  const key = getOwn(selection, v.by);
  if (key === undefined || key === 'by') return undefined;
  if (!Object.hasOwn(v, key)) return v;
  const branch = getOwn(v, key) as Varying<T> | undefined;
  const inner = withoutUnreachableAt(branch, selection);
  if (inner === branch) return v;
  const rest: Record<string, unknown> = { ...v };
  if (inner === undefined) delete rest[key];
  else setOwn(rest, key, inner);
  return Object.keys(rest).some((k) => k !== 'by') ? (rest as Varying<T>) : undefined;
}

/** The branch of `v` that `selection` names; throws when it names none, where writing a leaf would drop every branch. */
function branchOf(v: { readonly by: string }, selection: AxisChoice): string {
  const key = getOwn(selection, v.by);
  if (key === undefined || key === 'by') throw new Error(`no ${v.by} value is chosen, so no branch of this variation can be edited`);
  return key;
}

/** `v` with the leaf at `selection` replaced by `leaf`; every other branch of a `by` stays as it was. */
export function writeAt<T>(v: Varying<T> | undefined, selection: AxisChoice, leaf: T): Varying<T> {
  if (!isByAxis(v)) return leaf;
  const key = branchOf(v, selection);
  return { ...v, [key]: writeAt(getOwn(v, key) as Varying<T> | undefined, selection, leaf) } as Varying<T>;
}

/** `v` without its leaf at `selection`; every other branch of a `by` stays. Undefined when nothing is left, and `v`
 *  itself when it holds no leaf there. */
export function clearAt<T>(v: Varying<T> | undefined, selection: AxisChoice): Varying<T> | undefined {
  if (!isByAxis(v)) return undefined;
  const key = branchOf(v, selection);
  if (!Object.hasOwn(v, key)) return v;
  const branch = getOwn(v, key) as Varying<T> | undefined;
  const inner = clearAt(branch, selection);
  if (inner === branch) return v;
  const rest: Record<string, unknown> = { ...v };
  if (inner === undefined) delete rest[key];
  else setOwn(rest, key, inner);
  return Object.keys(rest).some((k) => k !== 'by') ? (rest as Varying<T>) : undefined;
}

/** `v` with `leaf` written at `selection`, each branch `v` lacks on the way taking its `by`s from `template`: so a leaf
 *  written over a value that varies, where `v` holds nothing, stays at this selection's branch instead of covering all. */
export function writeAlong<T>(v: Varying<T> | undefined, template: unknown, selection: AxisChoice, leaf: T, used: ReadonlySet<string> = new Set()): Varying<T> {
  if (v === undefined) return pathAt(template, selection, leaf, used);
  if (!isByAxis(v)) return leaf;
  const key = branchOf(v, selection);
  const inner = Object.hasOwn(v, key) ? (getOwn(v, key) as Varying<T>) : undefined;
  return { ...v, [key]: writeAlong(inner, template, selection, leaf, new Set([...used, v.by])) } as Varying<T>;
}

/** `leaf` alone at `selection`'s branch of every `by` `template` names on its path there, those in `used` aside. */
function pathAt<T>(template: unknown, selection: AxisChoice, leaf: T, used: ReadonlySet<string>): Varying<T> {
  if (!isByAxis(template)) return leaf;
  const key = getOwn(selection, template.by);
  if (key === undefined || key === 'by') return leaf;
  const inner = Object.hasOwn(template, key) ? (template as Record<string, unknown>)[key] : undefined;
  if (used.has(template.by)) return pathAt(inner, selection, leaf, used);
  return { by: template.by, [key]: pathAt(inner, selection, leaf, new Set([...used, template.by])) } as Varying<T>;
}

/** Whether the definition's own pin on `name` holds a leaf at `selection`: what Unpin and Reset can remove there. */
export const ownPinLeafAt = (def: ThemeDefinition, name: string, selection: AxisChoice): boolean =>
  leafAt(getOwn(def.pins ?? {}, name), selection) !== undefined;

/** `def` without its own pin's leaf at `selection`, every other branch kept; the pin goes once nothing is left of it. Where
 *  the pin's path here varies by an axis the theme does not declare, that branch goes, and the branches other selections
 *  reach stay. `def` itself where it holds no leaf there. */
export function clearPinAt(def: ThemeDefinition, name: string, selection: AxisChoice): ThemeDefinition {
  const pinned = getOwn(def.pins ?? {}, name);
  if (pinned === undefined) return def;
  const rest = reachableAt(pinned, selection) ? clearAt(pinned, selection) : withoutUnreachableAt(pinned, selection);
  if (rest === pinned) return def;
  return rest === undefined ? removePin(def, name) : setPin(def, name, rest);
}

/** Whether every `by` in `v` names an axis of `axes`. */
function declaredIn(v: unknown, axes: AxisDefs): boolean {
  if (!isByAxis(v)) return true;
  return Object.hasOwn(axes, v.by) && Object.entries(v).every(([k, x]) => k === 'by' || declaredIn(x, axes));
}

/**
 * `own` with every selection where it holds no leaf filled with `leafOf` there, where that gives one; the branches `own`
 * already holds are kept as they are. What is filled varies only by the axes its values differ on, and is a single leaf
 * where every selection gets the same one. A pin varying by an axis `axes` lacks is replaced. Undefined when nothing is left.
 */
export function fillPin<T>(own: Varying<T> | undefined, axes: AxisDefs, selections: readonly AxisChoice[], leafOf: (selection: AxisChoice) => T | undefined): Varying<T> | undefined {
  const memo = new Map<string, T | undefined>();
  const at = (s: AxisChoice) => {
    const key = JSON.stringify(Object.keys(axes).map((a) => getOwn(s, a)));
    if (!memo.has(key)) memo.set(key, leafOf(s));
    return memo.get(key);
  };
  const valuesOf = (axis: string) => Object.keys(getOwn(axes, axis)?.values ?? {});
  const build = (sels: readonly AxisChoice[], names: readonly string[]): Varying<T> | undefined => {
    const leaves = sels.map(at);
    if (leaves.every((l) => l === undefined)) return undefined;
    if (leaves.every((l) => l !== undefined && deepEqual(l, leaves[0]))) return leaves[0];
    for (const axis of names) {
      const rest = names.filter((n) => n !== axis);
      const groups = valuesOf(axis).map((v) => [v, build(sels.filter((s) => getOwn(s, axis) === v), rest)] as const);
      if (groups.some(([, b]) => !deepEqual(b, groups[0]![1]))) {
        return { by: axis, ...Object.fromEntries(groups.filter(([, b]) => b !== undefined)) } as Varying<T>;
      }
    }
    return leaves.find((l) => l !== undefined);
  };
  const into = (v: Varying<T> | undefined, sels: readonly AxisChoice[], names: readonly string[]): Varying<T> | undefined => {
    if (v === undefined) return build(sels, names);
    if (!isByAxis(v)) return v;
    const rest = names.filter((n) => n !== v.by);
    const out: Record<string, unknown> = { ...v };
    for (const value of valuesOf(v.by)) {
      const sub = sels.filter((s) => getOwn(s, v.by) === value);
      if (sub.length === 0) continue;
      const filled = into(Object.hasOwn(v, value) ? (getOwn(v, value) as Varying<T>) : undefined, sub, rest);
      if (filled !== undefined) setOwn(out, value, filled);
    }
    return out as Varying<T>;
  };
  return into(declaredIn(own, axes) ? own : undefined, selections, Object.keys(axes));
}

export function setPin(def: ThemeDefinition, name: string, value: Varying<PinValue>): ThemeDefinition {
  return { ...def, pins: withEntry(def.pins, name, value) };
}

export function removePin(def: ThemeDefinition, name: string): ThemeDefinition {
  if (!def.pins || !Object.hasOwn(def.pins, name)) return def;
  const pins = { ...def.pins };
  delete pins[name];
  if (Object.keys(pins).length > 0) return { ...def, pins };
  const out: Mutable<ThemeDefinition> = { ...def };
  delete out.pins;
  return out;
}

/** Drops the definition's own pins on every step of `ramp`. A pin a parent holds stays, and so does one on a step another
 *  layer's entry replaced, since that pin is over the replacing token, not over the ramp. */
export function adoptGenerated(def: ThemeDefinition, lookup: Lookup, ramp: string): ThemeDefinition {
  const { def: merged, replaced } = foldChain(def, lookup);
  const entry = getOwn(merged.ramps ?? {}, ramp);
  if (!entry) return def;
  return declaredSteps(entry, merged)
    .filter((step) => !replaced.ramps.has(stepKey(ramp, step)))
    .reduce((d, step) => removePin(d, `${ramp}-${step}`), def);
}

/** Replaces a ramp's entry; a ramp the definition only inherits is copied in first. */
export function setRamp(def: ThemeDefinition, lookup: Lookup, ramp: string, update: (entry: RampDef) => RampDef): ThemeDefinition {
  const current = getOwn(def.ramps ?? {}, ramp) ?? getOwn(mergeChain(def, lookup).ramps ?? {}, ramp);
  return current ? { ...def, ramps: withEntry(def.ramps, ramp, update(current)) } : def;
}

export function setScale(def: ThemeDefinition, lookup: Lookup, scale: string, update: (entry: ScaleDef) => ScaleDef): ThemeDefinition {
  const current = getOwn(def.scales ?? {}, scale) ?? getOwn(mergeChain(def, lookup).scales ?? {}, scale);
  return current ? { ...def, scales: withEntry(def.scales, scale, update(current)) } : def;
}

export function setSemantic(def: ThemeDefinition, name: string, rule: Varying<SemanticRule>): ThemeDefinition {
  return { ...def, semantics: withEntry(def.semantics, name, rule) };
}

/** Why a semantic rule picked for a selection cannot be read, as derive's own gate says, or undefined when it can. derive
 *  reports such a rule and carries on, so the editor must draw it without reading the fields it lacks. */
export const ruleProblemOf = (rule: unknown): string | undefined => (isPlainObject(rule) ? ruleProblem(rule) : 'a rule must be an object');

export function ruleSummary(rule: Varying<SemanticRule>): string {
  if (isByAxis(rule)) {
    const branches = Object.entries(rule).filter(([k]) => k !== 'by');
    return `by ${rule.by}: ${branches.map(([, v]) => ruleSummary(v as Varying<SemanticRule>)).join(' / ')}`;
  }
  const problem = ruleProblemOf(rule);
  if (problem !== undefined) return `invalid: ${problem}`;
  const r = rule as SemanticRule;
  if ('ref' in r) return r.alpha === undefined ? r.ref : `${r.ref} at ${Math.round(r.alpha * 100)}%`;
  if ('contrast' in r) return `${r.ramp} ≥ ${r.contrast.min}:1 against ${r.contrast.against.join(', ')}`;
  if ('offset' in r) return `${r.from} ${r.offset} ${r.dir}`;
  if ('step' in r) return isByAxis(r.step) ? `${r.ramp} by ${r.step.by}` : `${r.ramp}-${r.step}`;
  return String(r.value);
}

/** The ramp step a token's reference chain ends on, as derive places an offset: the name holding the chain's final value,
 *  pins applied, when a ramp made it. A step pinned to a literal keeps its place; one pinned to an alias moves to wherever
 *  the alias ends. Undefined when the chain ends on anything else, or comes back on itself. */
export function stepOf(name: string, result: DeriveResult): string | undefined {
  const seen = new Set<string>();
  for (let n = name; !seen.has(n); ) {
    seen.add(n);
    const value: unknown = getOwn(result.tokens, n)?.value;
    const next = typeof value === 'string' ? refTarget(value) : null;
    if (next === null) return getOwn(result.provenance, n)?.layer === 'ramps' ? n : undefined;
    n = next;
  }
  return undefined;
}
