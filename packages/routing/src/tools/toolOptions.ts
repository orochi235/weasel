/**
 * Tool options: the settings a tool's user adjusts while it is active, such as
 * a brush's size or a shape's fill. A tool declares them as a prefs group whose
 * leaves are params of the actions it binds; the host holds their values
 * (`toolOptionValues` dep) and `<SceneCanvas>` tunes those actions from them
 * while the tool is active. An option may name a shared key, and every tool
 * naming that key reads and writes one value. A tool whose options name a size
 * or a strength also gets step actions for them (`toolOptionSteps`).
 */
import type { PrefGroup, PrefLeaf, PrefNumber } from '@weasel-js/prefs-schema';
import { isPrefLeaf, prefBoundedNumber, prefClampNumber, prefHoldsValue, prefValueAbsent, repairPrefValue } from '@weasel-js/prefs-schema';
import { endlessAllows } from '@weasel-js/quantity';
import { createPart, deepEqual, getOwn, setOwn } from '@weasel-js/registry';
import { entryAt, putAt } from './optionPaths';
import { batchToolOptions, type ToolOptionValues } from './toolOptionStore';

export { batchToolOptions, createToolOptionValues, type ToolOptionValues } from './toolOptionStore';

/** How a step action moves one option: by a factor, or by an amount. */
export interface ToolOptionStep {
  /** The option's key in `prefs`, or the dotted path of one in a group (`tip.size`). */
  option: string;
  /** Each step multiplies (or divides) the value by this. */
  times?: number;
  /** Each step adds (or takes away) this. Used when `times` is absent. */
  plus?: number;
}

/** For some of a tool's options, the shared key each reads and writes, or
 *  `null` for one kept per tool, overriding a share the tool's def names. An entry names an option by its path, so a
 *  leaf in a group (`tip.size`) can be shared apart from the group, or kept the tool's own inside a shared one. */
export type ToolOptionShare = Readonly<Record<string, string | null>>;

/** What a tool declares about its options. See {@link ToolDef.options}. */
export interface ToolOptionsSpec {
  /** The action, or actions, the options are params of: each leaf of `prefs`
   *  is the param of the same key, and a leaf in a group the param nested at its path (`{ tip: { size } }`). */
  actionId: string | readonly string[];
  /** The options, keyed by param, with their bounds and defaults. A host draws
   *  them from this (a group drawn `as: 'bar'` makes an options row) and keeps
   *  their values in its prefs. */
  prefs: PrefGroup;
  /** Options whose value is shared with every tool naming the same key: a
   *  shape tool's `fill`, which every shape tool reads. An option left out is
   *  the tool's own. A tool's user lays a share over this with
   *  {@link shareToolOptions}. */
  share?: ToolOptionShare;
  /** The option `[` and `]` step: how large the tool acts. */
  size?: ToolOptionStep;
  /** The option `Shift+[` and `Shift+]` step: how hard it acts. */
  strength?: ToolOptionStep;
}

/** The owner shared options are kept under in a {@link ToolOptionValues}, beside each tool's own. */
export const SHARED_TOOL_OPTIONS = 'shared';

/** `options` with `share` laid over its own: what a tool hook's `share` option does. */
export function shareToolOptions(options: ToolOptionsSpec, share: ToolOptionShare | undefined): ToolOptionsSpec {
  if (!share || Object.keys(share).length === 0) return options;
  return { ...options, share: { ...options.share, ...share } };
}

/** `options` with the default of `option`, a leaf's dotted path in a group, made `value`, repaired as a held value is (a number held to the leaf's bounds):
 *  a tool hook's way to take a starting value from its caller. `undefined`, or an option it does not declare, leaves
 *  `options` as they are; so does a value the leaf cannot read, with a warning. */
export function withToolOptionDefault(options: ToolOptionsSpec, option: string, value: unknown): ToolOptionsSpec {
  const leaf = value === undefined ? undefined : toolOptionLeaf(options, option);
  if (!leaf) return options;
  const repaired = readHeld(leaf, value);
  if (repaired === undefined) {
    console.warn(`weasel: tool option "${option}" cannot start at ${String(value)}; it keeps its default`);
    return options;
  }
  return { ...options, prefs: withLeafAt(options.prefs, option.split('.'), { ...leaf, default: repaired } as PrefLeaf) };
}

/** `group` with `leaf` at `path`, each group on the way copied. */
function withLeafAt(group: PrefGroup, [key, ...rest]: readonly string[], leaf: PrefLeaf): PrefGroup {
  const children = { ...group.children };
  setOwn(children, key!, rest.length === 0 ? leaf : withLeafAt(getOwn(children, key!) as PrefGroup, rest, leaf));
  return { ...group, children };
}

/** The actions `options` are params of. */
export function toolOptionActionIds(options: ToolOptionsSpec): readonly string[] {
  return typeof options.actionId === 'string' ? [options.actionId] : options.actionId;
}

/** Throws for a tool id whose options would land in the {@link SHARED_TOOL_OPTIONS} group: `shared` itself, or an id
 *  under it (`shared.x`), as a prefs store nests a dotted name. */
export function checkToolOptionOwner(toolId: string): void {
  if (toolId === SHARED_TOOL_OPTIONS || toolId.startsWith(`${SHARED_TOOL_OPTIONS}.`)) {
    throw new Error(`weasel: tool id "${toolId}" with options would share the "${SHARED_TOOL_OPTIONS}" group every tool's shared options are kept in`);
  }
}

/** The tool whose options are live: the newest held on its key (of those `among` names, when given), else the
 *  active one. It reads no mode; where one can leave a tool out, `ToolsApi.routed` is the answer. */
export function liveTool(
  slot: { active: string | null; hotkeyStack?: readonly string[] } | undefined, among?: ReadonlySet<string>,
): string | null {
  const stack = slot?.hotkeyStack ?? [];
  for (let i = stack.length - 1; i >= 0; i--) if (!among || among.has(stack[i]!)) return stack[i]!;
  return slot?.active ?? null;
}

/** Where `toolId`'s option `option` is kept: under the tool, or under its shared key. `option` may be a leaf's dotted
 *  path in a group. A share may name an option at any path: the longest entry that is `option` or a group holding it
 *  decides, and a group's leaves go with it, each at its path under the group's key, unless an entry of their own
 *  names another key or `null` to keep one the tool's own. */
export function toolOptionSlot(toolId: string, options: ToolOptionsSpec, option: string): { owner: string; key: string } {
  const share = options.share;
  if (share) {
    for (let end = option.length; end > 0; end = option.lastIndexOf('.', end - 1)) {
      const at = end === option.length ? option : option.slice(0, end);
      if (!Object.hasOwn(share, at)) continue;
      const shared = share[at];
      return shared ? { owner: SHARED_TOOL_OPTIONS, key: shared + option.slice(end) } : { owner: toolId, key: option };
    }
  }
  return { owner: toolId, key: option };
}

/** `option`'s leaf in `options`, if it has one that holds a value; `option` may be a leaf's dotted path in a group. */
export function toolOptionLeaf(options: ToolOptionsSpec, option: string): PrefLeaf | undefined {
  let at: PrefGroup | PrefLeaf | undefined = options.prefs;
  for (const key of option.split('.')) at = at && !isPrefLeaf(at) ? getOwn(at.children, key) : undefined;
  return at && isPrefLeaf(at) && prefHoldsValue(at) ? at : undefined;
}

/** `option`'s leaf when it is a number. */
export function toolOptionNumberLeaf(options: ToolOptionsSpec, option: string): PrefNumber | undefined {
  const leaf = toolOptionLeaf(options, option);
  return leaf?.kind === 'number' ? (leaf as PrefNumber) : undefined;
}

/** What `held` reads as for `leaf`, or `undefined` for nothing it can read. */
function readHeld(leaf: PrefLeaf, held: unknown): unknown {
  if (prefValueAbsent(leaf, held)) return undefined;
  if (leaf.kind === 'number') {
    if (typeof held !== 'number' || Number.isNaN(held)) return undefined;
    // An infinity this leaf has no endless end for, as a tool sharing the option may hold, reads as the bound it passes.
    if (!Number.isFinite(held) && !endlessAllows((leaf as PrefNumber).endless, held)) {
      const bound = held > 0 ? (leaf as PrefNumber).max : (leaf as PrefNumber).min;
      if (bound === undefined) return undefined;
      held = bound;
    }
  }
  // Repaired against a default nothing else can be, so a value clamped onto the real default still reads.
  const repaired = repairPrefValue({ ...leaf, default: REJECTED } as PrefLeaf, held);
  return repaired === REJECTED ? undefined : repaired;
}

const REJECTED = Symbol('rejected');

const isClearable = (leaf: PrefLeaf): boolean => (leaf as { clearable?: boolean }).clearable === true;

/** Each leaf of `prefs` that holds a value, by dotted path: a leaf in a group `tip` at `tip.size`. */
const valueLeavesOf = createPart((prefs: PrefGroup): readonly [string, PrefLeaf][] => {
  const found: [string, PrefLeaf][] = [];
  const walk = (group: PrefGroup, prefix: string): void => {
    for (const [key, child] of Object.entries(group.children)) {
      const path = prefix + key;
      if (!isPrefLeaf(child)) walk(child, `${path}.`);
      else if (prefHoldsValue(child)) found.push([path, child]);
    }
  };
  walk(prefs, '');
  return found;
});

const optionKeys = (options: ToolOptionsSpec): readonly [string, PrefLeaf][] => valueLeavesOf(options.prefs);

/** What `toolId`'s option at `path` reads as from its slot in `values`: a `value` of `undefined` where the slot holds
 *  a clearable option cleared, and no entry where it holds nothing the leaf can read. */
function heldAt(
  toolId: string, options: ToolOptionsSpec, values: ToolOptionValues, path: string, leaf: PrefLeaf,
): { value: unknown } | undefined {
  const slot = toolOptionSlot(toolId, options, path);
  const held = entryAt(values.get(slot.owner), slot.key);
  if (!held) return undefined;
  if (isClearable(leaf) && prefValueAbsent(leaf, held.value)) return { value: undefined };
  const value = readHeld(leaf, held.value);
  return value === undefined ? undefined : { value };
}

const boundBySiblings = (leaf: PrefLeaf): leaf is PrefNumber =>
  leaf.kind === 'number' && ((leaf as PrefNumber).minAt !== undefined || (leaf as PrefNumber).maxAt !== undefined);

/** `leaf` with the bounds it reads from its sibling options (`minAt`, `maxAt`) read from `params`, a tool's options'
 *  values by path. */
export function boundedLeafFor(leaf: PrefNumber, params: Readonly<Record<string, unknown>>): PrefNumber {
  return prefBoundedNumber(leaf, (path) => entryAt(params, path)?.value);
}

/** The options `values` holds for `toolId`, each read from its slot and a leaf in a group nested in it: only those
 *  held, so an option it does not hold leaves whatever else sets it in place, and one held cleared is `undefined`. A number is held inside the bounds it
 *  reads from its sibling options. */
export function heldToolOptions(
  toolId: string, options: ToolOptionsSpec, values: ToolOptionValues | undefined,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!values) return out;
  let all: Record<string, unknown> | undefined;
  for (const [path, leaf] of optionKeys(options)) {
    const held = heldAt(toolId, options, values, path, leaf);
    if (!held) continue;
    if (boundBySiblings(leaf)) all ??= toolOptionParams(toolId, options, values);
    putAt(out, path, boundBySiblings(leaf) ? entryAt(all!, path)?.value : held.value);
  }
  return out;
}

/** Every option's value for `toolId`, a leaf in a group nested in it: what its slot in `values` holds,
 *  `undefined` for one cleared, else its default, a number held inside the bounds it reads from its sibling options, each read as its own bounds leave it.
 *  Options that bound each other in a ring are each read against what the others hold. */
export function toolOptionParams(
  toolId: string, options: ToolOptionsSpec, values: ToolOptionValues | undefined,
): Record<string, unknown> {
  const held: Record<string, unknown> = {};
  const leaves = optionKeys(options);
  for (const [path, leaf] of leaves) {
    const at = values ? heldAt(toolId, options, values, path, leaf) : undefined;
    putAt(held, path, at ? at.value : (leaf as { default?: unknown }).default);
  }
  if (!leaves.some(([, leaf]) => boundBySiblings(leaf))) return held;
  const resolve = boundResolver(leaves, held);
  const out: Record<string, unknown> = {};
  for (const [path, leaf] of leaves) putAt(out, path, resolve(path, leaf));
  return out;
}

/** Whether one of the dotted paths `a` and `b` is the other, or holds it. */
const onOnePath = (a: string, b: string): boolean => a === b || a.startsWith(`${b}.`) || b.startsWith(`${a}.`);

/** Reads each of `leaves` from `held` inside the bounds it reads from its siblings, resolved the same way first, so no
 *  answer turns on the order the leaves are declared in. */
function boundResolver(
  leaves: readonly [string, PrefLeaf][], held: Readonly<Record<string, unknown>>,
): (path: string, leaf: PrefLeaf) => unknown {
  const done = new Map<string, unknown>();
  const resolving = new Set<string>();
  // Whether the option being resolved read one already being resolved: its answer then holds for that ring's start alone.
  let ring = false;
  const read = (path: string): unknown => {
    const near: Record<string, unknown> = {};
    for (const [at, leaf] of leaves) if (onOnePath(at, path)) putAt(near, at, resolve(at, leaf));
    return entryAt(near, path)?.value;
  };
  const resolve = (path: string, leaf: PrefLeaf): unknown => {
    const value = entryAt(held, path)?.value;
    if (typeof value !== 'number' || !boundBySiblings(leaf)) return value;
    if (done.has(path)) return done.get(path);
    if (resolving.has(path)) {
      ring = true;
      return prefClampNumber(leaf, value);
    }
    const outer = ring;
    ring = false;
    resolving.add(path);
    const v = prefClampNumber(prefBoundedNumber(leaf, read), value);
    resolving.delete(path);
    if (!ring) done.set(path, v);
    ring ||= outer;
    return v;
  };
  return resolve;
}

/** Write `value` as `toolId`'s option `option`, a leaf's dotted path in a group, into its slot. */
export function setToolOption(
  toolId: string, options: ToolOptionsSpec, values: ToolOptionValues, option: string, value: unknown,
): void {
  const slot = toolOptionSlot(toolId, options, option);
  values.set(slot.owner, slot.key, value);
}

/** Write each of `toolId`'s options that `params` sets to a new value into its slot, a leaf in a group read from
 *  `params` nested. A clearable option `params` holds as `undefined` (or `null`) is cleared in its slot. All of them
 *  are one change to a store that can batch. An option reads as `params` gave it afterward, so one whose bound the same
 *  `params` move is judged against the bound as moved. */
export function keepToolOptions(
  toolId: string, options: ToolOptionsSpec, values: ToolOptionValues, params: Readonly<Record<string, unknown>>,
): void {
  batchToolOptions(values, () => writeParams(toolId, options, values, params));
}

function writeParams(
  toolId: string, options: ToolOptionsSpec, values: ToolOptionValues, params: Readonly<Record<string, unknown>>,
): void {
  const left = new Map<string, unknown>();
  for (const [path, leaf] of optionKeys(options)) {
    const given = entryAt(params, path);
    if (!given) continue;
    if (isClearable(leaf) && prefValueAbsent(leaf, given.value)) {
      const at = heldAt(toolId, options, values, path, leaf);
      if (!at || at.value !== undefined) setToolOption(toolId, options, values, path, undefined);
      continue;
    }
    const v = readHeld(leaf, given.value);
    if (v !== undefined) left.set(path, v);
  }
  // A write can move the bounds the rest are read inside, so what is left is judged again until none reads differently.
  for (let wrote = true; wrote;) {
    wrote = false;
    const now = toolOptionParams(toolId, options, values);
    for (const [path, v] of left) {
      if (deepEqual(v, entryAt(now, path)?.value)) continue;
      left.delete(path);
      setToolOption(toolId, options, values, path, v);
      wrote = true;
    }
  }
}

/** The first multiple of `grid` past `value` in `dir`, a float error short of one not counting as one. */
function nextOnGrid(value: number, grid: number, dir: 1 | -1): number {
  const k = value / grid;
  return (dir === 1 ? Math.floor(k + 1e-6) + 1 : Math.ceil(k - 1e-6) - 1) * grid;
}

/** `value` moved one step up (`dir` 1) or down (-1), within the leaf's bounds
 *  and rounded to its `step`. An endless end steps on to the infinity it stands for, and back. */
export function steppedOption(leaf: PrefNumber, value: number, step: ToolOptionStep, dir: 1 | -1): number {
  const end = dir === 1 ? leaf.max : leaf.min;
  if (value === dir * Infinity || (value === end && endlessAllows(leaf.endless, dir * Infinity))) return dir * Infinity;
  if (Number.isNaN(value)) return leaf.min ?? value;
  if (!Number.isFinite(value)) return (value > 0 ? leaf.max : leaf.min) ?? Math.sign(value) * Number.MAX_VALUE;
  const scaled = step.times === undefined ? undefined : value * step.times ** dir;
  // A scale cannot leave 0, and moves a negative value the wrong way: there it steps by `leaf.step`, else 1.
  const plus = step.times === undefined ? step.plus : undefined;
  const scales = scaled !== undefined && value !== 0 && (scaled - value) * dir >= 0;
  const moved = scales ? scaled : value + dir * (plus ?? leaf.step ?? 1);
  const snapped = leaf.step ? Math.round(moved / leaf.step) * leaf.step : moved;
  // A step that rounds back to where it began, or past it, still moves on to the next grid point.
  const stepped = leaf.step && (snapped - value) * dir < leaf.step * 1e-6 ? nextOnGrid(value, leaf.step, dir) : snapped;
  // Past the double range a finite option has nowhere further to go than the largest double.
  const next = Number.isFinite(stepped) ? stepped : dir * Number.MAX_VALUE;
  const clamped = prefClampNumber(leaf, next);
  // Sheds a sum's float noise (`0.6 + 0.1`), at any magnitude, unless shedding it would undo the step or move it by
  // more than noise: past 12 digits, rounding to them can be a larger move than the step itself.
  const tidy = Number(clamped.toPrecision(12));
  const noise = Math.abs(tidy - clamped) <= Math.abs(clamped - value) * 1e-6;
  return clamped !== value && noise && (tidy - value) * dir > 0 && prefClampNumber(leaf, tidy) === tidy ? tidy : clamped;
}
