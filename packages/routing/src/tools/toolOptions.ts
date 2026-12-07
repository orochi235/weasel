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
import { prefBoundedNumber, prefClampNumber, prefValueAbsent, repairPrefValue } from '@weasel-js/prefs-schema';
import { endlessAllows } from '@weasel-js/quantity';
import { createEmitter, deepEqual, getOwn, isPlainObject, setOwn } from '@weasel-js/registry';

/** How a step action moves one option: by a factor, or by an amount. */
export interface ToolOptionStep {
  /** The option's key in `prefs`. */
  option: string;
  /** Each step multiplies (or divides) the value by this. */
  times?: number;
  /** Each step adds (or takes away) this. Used when `times` is absent. */
  plus?: number;
}

/** For some of a tool's options, the shared key each reads and writes, or
 *  `null` for one kept per tool, overriding a share the tool's def names. */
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

/** Where a host keeps tool options' values: the `toolOptionValues` dep. Values
 *  are kept by owner, a tool's id or {@link SHARED_TOOL_OPTIONS}. */
export interface ToolOptionValues {
  /** `owner`'s values, sparse: an option missing from it reads its default.
   *  The same object until one of them changes. */
  get(owner: string): Readonly<Record<string, unknown>>;
  set(owner: string, key: string, value: unknown): void;
  subscribe(listener: () => void): () => void;
}

const NONE: Readonly<Record<string, unknown>> = Object.freeze({});

/** Whether `tree` holds an own entry at the dotted `path`, and what. */
function entryAt(tree: Readonly<Record<string, unknown>>, path: string): { value: unknown } | undefined {
  const parts = path.split('.');
  let at: unknown = tree;
  for (const part of parts.slice(0, -1)) at = at !== null && typeof at === 'object' ? getOwn(at as Record<string, unknown>, part) : undefined;
  const last = parts.at(-1)!;
  return at !== null && typeof at === 'object' && Object.hasOwn(at, last) ? { value: (at as Record<string, unknown>)[last] } : undefined;
}

/** Set `value` at the dotted `path` in `tree` itself, making the groups on the way. */
function putAt(tree: Record<string, unknown>, path: string, value: unknown): void {
  const parts = path.split('.');
  let at = tree;
  for (const part of parts.slice(0, -1)) {
    let next = getOwn(at, part);
    if (!isPlainObject(next)) setOwn(at, part, (next = {}));
    at = next as Record<string, unknown>;
  }
  setOwn(at, parts.at(-1)!, value);
}

/** `tree` with `value` at the dotted `path`, each group on the way copied. */
function withValueAt(tree: Readonly<Record<string, unknown>> | undefined, path: string, value: unknown): Record<string, unknown> {
  const dot = path.indexOf('.');
  const out = { ...tree };
  if (dot < 0) {
    setOwn(out, path, value);
    return out;
  }
  const head = path.slice(0, dot);
  const below = getOwn(out, head);
  setOwn(out, head, withValueAt(isPlainObject(below) ? below : undefined, path.slice(dot + 1), value));
  return out;
}

/** A {@link ToolOptionValues} held in memory, for a host that keeps no prefs. A dotted key is kept nested, as a prefs
 *  store keeps it. */
export function createToolOptionValues(): ToolOptionValues {
  const values = new Map<string, Record<string, unknown>>();
  const changed = createEmitter();
  return {
    get: (owner) => values.get(owner) ?? NONE,
    set(owner, key, value) {
      const held = values.get(owner);
      const at = held && entryAt(held, key);
      if (at && deepEqual(at.value, value)) return;
      values.set(owner, withValueAt(held, key, value));
      changed.emit();
    },
    subscribe: changed.subscribe,
  };
}

/** `options` with `share` laid over its own: what a tool hook's `share` option does. */
export function shareToolOptions(options: ToolOptionsSpec, share: ToolOptionShare | undefined): ToolOptionsSpec {
  if (!share || Object.keys(share).length === 0) return options;
  return { ...options, share: { ...options.share, ...share } };
}

/** `options` with `option`'s default made `value`, repaired as a held value is (a number held to the leaf's bounds):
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
  return { ...options, prefs: { ...options.prefs, children: { ...options.prefs.children, [option]: { ...leaf, default: repaired } as PrefLeaf } } };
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
 *  path in a group; a share names a top-level option, and the leaves of a group it names go with it. */
export function toolOptionSlot(toolId: string, options: ToolOptionsSpec, option: string): { owner: string; key: string } {
  const dot = option.indexOf('.');
  const top = dot < 0 ? option : option.slice(0, dot);
  const shared = options.share && Object.hasOwn(options.share, top) ? options.share[top] : null;
  return shared ? { owner: SHARED_TOOL_OPTIONS, key: dot < 0 ? shared : `${shared}${option.slice(dot)}` } : { owner: toolId, key: option };
}

/** `option`'s leaf in `options`, if it has one. */
export function toolOptionLeaf(options: ToolOptionsSpec, option: string): PrefLeaf | undefined {
  const children = options.prefs.children;
  const leaf = getOwn(children, option) as { kind?: string } | undefined;
  return leaf && typeof leaf.kind === 'string' ? (leaf as PrefLeaf) : undefined;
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

const leavesOf = new WeakMap<PrefGroup, readonly [string, PrefLeaf][]>();

/** Each of `options`' leaves that holds a value, by dotted path: a leaf in a group `tip` at `tip.size`. */
function optionKeys(options: ToolOptionsSpec): readonly [string, PrefLeaf][] {
  let out = leavesOf.get(options.prefs);
  if (!out) {
    const found: [string, PrefLeaf][] = [];
    const walk = (group: PrefGroup, prefix: string): void => {
      for (const [key, child] of Object.entries(group.children)) {
        const path = prefix + key;
        if (typeof (child as { kind?: unknown }).kind === 'string') {
          if ('default' in child || isClearable(child as PrefLeaf)) found.push([path, child as PrefLeaf]);
        } else if (isPlainObject((child as { children?: unknown }).children)) walk(child as PrefGroup, `${path}.`);
      }
    };
    walk(options.prefs, '');
    leavesOf.set(options.prefs, (out = found));
  }
  return out;
}

/** What `toolId`'s option at `path` reads as from its slot in `values`, or `undefined` where it holds nothing. */
function heldAt(toolId: string, options: ToolOptionsSpec, values: ToolOptionValues, path: string, leaf: PrefLeaf): unknown {
  const slot = toolOptionSlot(toolId, options, path);
  const held = entryAt(values.get(slot.owner), slot.key);
  return held ? readHeld(leaf, held.value) : undefined;
}

const boundBySiblings = (leaf: PrefLeaf): leaf is PrefNumber =>
  leaf.kind === 'number' && ((leaf as PrefNumber).minAt !== undefined || (leaf as PrefNumber).maxAt !== undefined);

/** `leaf` with the bounds it reads from its sibling options (`minAt`, `maxAt`) read from `params`, a tool's options'
 *  values by path. */
export function boundedLeafFor(leaf: PrefNumber, params: Readonly<Record<string, unknown>>): PrefNumber {
  return prefBoundedNumber(leaf, (path) => entryAt(params, path)?.value);
}

/** The options `values` holds for `toolId`, each read from its slot and a leaf in a group nested in it: only those
 *  held, so an option it does not hold leaves whatever else sets it in place. A number is held inside the bounds it
 *  reads from its sibling options. */
export function heldToolOptions(
  toolId: string, options: ToolOptionsSpec, values: ToolOptionValues | undefined,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!values) return out;
  let all: Record<string, unknown> | undefined;
  for (const [path, leaf] of optionKeys(options)) {
    let v = heldAt(toolId, options, values, path, leaf);
    if (v !== undefined && boundBySiblings(leaf)) v = entryAt((all ??= toolOptionParams(toolId, options, values)), path)?.value;
    if (v !== undefined) putAt(out, path, v);
  }
  return out;
}

/** Every option's value for `toolId`, a leaf in a group nested in it: what its slot in `values` holds, else its
 *  default, a number held inside the bounds it reads from its sibling options. */
export function toolOptionParams(
  toolId: string, options: ToolOptionsSpec, values: ToolOptionValues | undefined,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [path, leaf] of optionKeys(options)) {
    const v = values ? heldAt(toolId, options, values, path, leaf) : undefined;
    putAt(out, path, v !== undefined ? v : (leaf as { default?: unknown }).default);
  }
  for (const [path, leaf] of optionKeys(options)) {
    const held = boundBySiblings(leaf) ? entryAt(out, path)?.value : undefined;
    if (typeof held !== 'number') continue;
    const v = prefClampNumber(boundedLeafFor(leaf as PrefNumber, out), held);
    if (!Object.is(v, held)) putAt(out, path, v);
  }
  return out;
}

/** Write `value` as `toolId`'s option `option`, a leaf's dotted path in a group, into its slot. */
export function setToolOption(
  toolId: string, options: ToolOptionsSpec, values: ToolOptionValues, option: string, value: unknown,
): void {
  const slot = toolOptionSlot(toolId, options, option);
  values.set(slot.owner, slot.key, value);
}

/** Write each of `toolId`'s options that `params` sets to a new value into its slot, a leaf in a group read from
 *  `params` nested. A clearable option `params` holds as `undefined` (or `null`) is cleared in its slot. */
export function keepToolOptions(
  toolId: string, options: ToolOptionsSpec, values: ToolOptionValues, params: Readonly<Record<string, unknown>>,
): void {
  const now = toolOptionParams(toolId, options, values);
  for (const [path, leaf] of optionKeys(options)) {
    const given = entryAt(params, path);
    if (!given) continue;
    if (isClearable(leaf) && prefValueAbsent(leaf, given.value)) {
      // An explicit clear, written as one where the slot holds a value.
      if (heldAt(toolId, options, values, path, leaf) !== undefined) setToolOption(toolId, options, values, path, undefined);
      continue;
    }
    const v = readHeld(leaf, given.value);
    if (v !== undefined && !deepEqual(v, entryAt(now, path)?.value)) setToolOption(toolId, options, values, path, v);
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
