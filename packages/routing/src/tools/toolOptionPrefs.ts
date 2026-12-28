/**
 * Tool options kept in a prefs store: the schema a host's prefs hold them
 * under, and the `toolOptionValues` that reads and writes them there.
 */
import type { PrefEnum, PrefGroup, PrefLeaf, PrefNumber, PrefString } from '@weasel-js/prefs-schema';
import { deepEqual, getOwn, isPlainObject, setOwn } from '@weasel-js/registry';
import { joinedPath } from './optionPaths';
import { placedGroup, placedNode } from './placedOptions';
import { takesUnrepaired } from './takesUnrepaired';
import { checkToolOptionOwner, SHARED_TOOL_OPTIONS, toolOptionSlot, type ToolOptionsSpec, type ToolOptionValues } from './toolOptions';

/** A tool as these read it: its id and its options. */
export interface OptionedTool {
  readonly id: string;
  readonly options?: ToolOptionsSpec;
}

/** The part of a `PrefsStore` {@link prefsToolOptionValues} uses. */
export interface ToolOptionPrefsStore {
  values(): Record<string, unknown>;
  set(path: string, value: unknown): void;
  /** Runs `write`, telling subscribers once of every `set` it made. */
  batch?(write: () => void): void;
  subscribe(listener: () => void): () => void;
}

/** How {@link toolOptionsPrefs} names its group, and the host's defaults for shared keys. */
export interface ToolOptionsPrefsSpec {
  name?: string;
  description?: string;
  /** Where the host mounts the group's children in its schema (`tools`), the `base` it gives
   *  {@link prefsToolOptionValues}: an option bounded or shown by another names it from there. Default the root. */
  base?: string;
  /** A shared key's default where the host decides it: the fill a new shape takes before anyone picks one. A key
   *  left out defaults as the first tool naming it declares. A shared group takes an object of its leaves' defaults. */
  shared?: Readonly<Record<string, unknown>>;
}

const isNumber = (leaf: PrefLeaf | PrefGroup): leaf is PrefNumber => 'kind' in leaf && leaf.kind === 'number';

const isEnum = (leaf: PrefLeaf | PrefGroup): leaf is PrefEnum => 'kind' in leaf && leaf.kind === 'enum';
const isString = (leaf: PrefLeaf | PrefGroup): leaf is PrefString => 'kind' in leaf && leaf.kind === 'string';

const endsOf = (e: PrefNumber['endless']) => ({ lo: e === 'min' || e === 'both', hi: e === 'max' || e === 'both' });

/** `held` widened to take every value `next` does, so a store repairing against it keeps what any tool may write.
 *  Throws where the two are not one kind, as no leaf takes both. */
function widened(key: string, held: PrefLeaf | PrefGroup, next: PrefLeaf | PrefGroup): PrefLeaf | PrefGroup {
  const kindOf = (n: PrefLeaf | PrefGroup) => ('kind' in n ? n.kind : 'group');
  if (kindOf(held) !== kindOf(next)) {
    throw new Error(`toolOptionsPrefs: the shared option "${key}" is of kind "${kindOf(held)}" for one tool and "${kindOf(next)}" for another`);
  }
  if (isNumber(held) && isNumber(next)) return widenedNumber(held, next);
  if (isEnum(held) && isEnum(next)) return widenedEnum(key, held, next);
  if (isString(held) && isString(next)) {
    const { maxLength: _maxLength, ...rest } = held;
    const maxLength = held.maxLength === undefined || next.maxLength === undefined ? undefined : Math.max(held.maxLength, next.maxLength);
    return { ...rest, ...(maxLength === undefined ? {} : { maxLength }) } as PrefString;
  }
  if (!deepEqual(repairShape(held), repairShape(next))) {
    throw new Error(`toolOptionsPrefs: the shared option "${key}" is a ${kindOf(held)} declared differently by two tools, and only a number, an enum or a string widens to take both`);
  }
  return held;
}

// What a leaf shows or labels, which no repair reads, so two tools may word a shared option each their own way.
const PRESENTATION = new Set([
  'name', 'description', 'default', 'tags', 'meta', 'hidden', 'showIf', 'enableIf', 'disabledReason', 'block', 'heading',
  'icon', 'pair', 'short', 'control', 'placeholder',
]);

// Keys of a node whose own keys are names a schema author chose (a field called `name`), never presentation.
const NAMED = new Set(['children', 'members', 'variants']);

/** `node` less what only presents it, down through every child it holds. */
function repairShape(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(repairShape);
  if (!node || typeof node !== 'object') return node;
  return Object.fromEntries(Object.entries(node).filter(([k]) => !PRESENTATION.has(k)).map(([k, v]) => [k, NAMED.has(k) ? namedShape(v) : repairShape(v)]));
}

/** A map of named nodes, each name kept and each node less what only presents it. */
function namedShape(map: unknown): unknown {
  if (!map || typeof map !== 'object' || Array.isArray(map)) return repairShape(map);
  return Object.fromEntries(Object.entries(map).map(([k, v]) => [k, repairShape(v)]));
}

/** Every tool's choices, and clearable with no default where any tool's leaf is: a default would bring a choice back
 *  the moment a clearing tool cleared the field. */
function widenedEnum(key: string, held: PrefEnum, next: PrefEnum): PrefEnum {
  if (held.encoding !== next.encoding) {
    throw new Error(`toolOptionsPrefs: the shared option "${key}" is an enum two tools store differently (its \`encoding\`), and a store repairing one's values would lose the other's`);
  }
  const have = new Set(held.options.map((o) => o.value));
  const options = [...held.options, ...next.options.filter((o) => !have.has(o.value))];
  const clearable = held.clearable === true || next.clearable === true;
  return { ...held, options, ...(clearable ? { clearable: true, default: undefined } : {}) } as PrefEnum;
}

function widenedNumber(held: PrefNumber, next: PrefNumber): PrefNumber {
  const {
    min: _min, max: _max, endless: _endless, step: _step, scale: _scale, stops: _stops, minAt: _minAt, maxAt: _maxAt,
    clearable: _clearable, ...rest
  } = held;
  const min = held.min === undefined || next.min === undefined ? undefined : Math.min(held.min, next.min);
  const max = held.max === undefined || next.max === undefined ? undefined : Math.max(held.max, next.max);
  const a = endsOf(held.endless);
  const b = endsOf(next.endless);
  const lo = a.lo || b.lo;
  const hi = a.hi || b.hi;
  const endless = lo && hi ? 'both' : lo ? 'min' : hi ? 'max' : undefined;
  // A constraint only one tool holds would refuse or misdraw the other's values, so it is kept only where both agree.
  const step = held.step === next.step ? held.step : undefined;
  const scale = held.scale === next.scale && (held.scale !== 'log' || (min !== undefined && min > 0)) ? held.scale : undefined;
  const stops = held.stops || next.stops ? [...new Set([...(held.stops ?? []), ...(next.stops ?? [])])].sort((x, y) => x - y) : undefined;
  const minAt = deepEqual(held.minAt, next.minAt) ? held.minAt : undefined;
  const maxAt = deepEqual(held.maxAt, next.maxAt) ? held.maxAt : undefined;
  const clearable = held.clearable === true || next.clearable === true;
  // A tool that clears the field without a default of its own reads unset, which a numeric default would hide.
  const unset = clearable && (held.default === undefined || next.default === undefined);
  return {
    ...rest, ...(min === undefined ? {} : { min }), ...(max === undefined ? {} : { max }), ...(endless ? { endless } : {}),
    ...(step === undefined ? {} : { step }), ...(scale === undefined ? {} : { scale }), ...(stops ? { stops } : {}),
    ...(minAt === undefined ? {} : { minAt }), ...(maxAt === undefined ? {} : { maxAt }),
    ...(clearable ? { clearable: true } : {}), ...(unset ? { default: undefined } : {}),
  } as PrefNumber;
}

const isGroup = (node: PrefLeaf | PrefGroup | undefined): node is PrefGroup => !!node && !('kind' in node);

/** `node` defaulting to the host's `value`. A leaf takes a value one of `declared`, the nodes the tools naming it
 *  declare, keeps as it is: checked against each tool's own, not the widened one, since 15 lies inside the widened
 *  1–30 of tools taking 1–10 and 20–30 yet each would read it clamped. A group takes an object of its leaves'
 *  defaults. Throws for any other value. */
function withHostDefault(key: string, node: PrefLeaf | PrefGroup, declared: readonly (PrefLeaf | PrefGroup)[], value: unknown): PrefLeaf | PrefGroup {
  if (!isGroup(node)) {
    if (!declared.some((own) => !isGroup(own) && takesUnrepaired(own, value))) {
      throw new Error(`toolOptionsPrefs: the host's default ${JSON.stringify(value)} for the shared option "${key}" is not a value any tool naming it takes`);
    }
    return { ...node, default: value } as PrefLeaf;
  }
  if (!isPlainObject(value)) {
    throw new Error(`toolOptionsPrefs: the host's default for the shared group "${key}" is ${JSON.stringify(value)}, not an object of its options' defaults`);
  }
  const children = { ...node.children };
  for (const [child, v] of Object.entries(value)) {
    const at = getOwn(children, child);
    if (!at) throw new Error(`toolOptionsPrefs: the host gives a default for "${key}.${child}", which the shared group "${key}" does not hold`);
    const below = declared.flatMap((own) => { const c = isGroup(own) ? getOwn(own.children, child) : undefined; return c ? [c] : []; });
    setOwn(children, child, withHostDefault(`${key}.${child}`, at, below, v));
  }
  return { ...node, children };
}

/** Lay `group` into `children` at `toolId`, a group per segment of a dotted id, as a prefs store nests the names it
 *  keeps. `places` holds every group a tool or a segment made, telling them from a tool's own option groups. Throws
 *  where one tool's option and another's group would sit in one place, whichever tool comes first. */
function placeToolGroup(children: Record<string, PrefLeaf | PrefGroup>, toolId: string, group: PrefGroup, places: WeakSet<object>): void {
  const parts = toolId.split('.');
  const optionAt = (part: string) => new Error(`toolOptionsPrefs: tool "${toolId}" would keep its options inside an option at "${part}"`);
  let at = children;
  for (const part of parts.slice(0, -1)) {
    const node = getOwn(at, part);
    if (node && !places.has(node)) throw optionAt(part);
    const next = node ?? { name: part, children: {} };
    if (!node) {
      setOwn(at, part, next);
      places.add(next);
    }
    at = (next as PrefGroup).children as Record<string, PrefLeaf | PrefGroup>;
  }
  const last = parts.at(-1)!;
  const held = getOwn(at, last);
  if (held && !(isGroup(held) && places.has(held))) throw optionAt(last);
  const below = held ? held.children : {};
  for (const key of Object.keys(group.children)) {
    if (Object.hasOwn(below, key)) throw new Error(`toolOptionsPrefs: tool "${toolId}"'s option "${key}" and the tool "${toolId}.${key}" would share one place`);
  }
  const placed = { ...group, children: { ...below, ...group.children } };
  places.add(placed);
  setOwn(at, last, placed);
}

/** A tool naming a shared key, by the path of the option it names it for. */
interface SharingTool { id: string; options: ToolOptionsSpec; path: string }

/** A node one tool keeps under a shared key with no dot, by its path among the tool's options. */
interface SharedNode { key: string; node: PrefLeaf | PrefGroup; path: string }

/** `toolId`'s options split by where each is kept: `own`, the group of those the tool keeps (`undefined` for none), and
 *  `shared`, each node it keeps under a shared key. A group a share names goes whole, unless an entry names an option
 *  inside it: then it is split, that option lifted out to its own key (or kept the tool's own, for `null`), the rest
 *  kept where the group goes, and a group the split leaves empty dropped. */
function splitToolOptions(toolId: string, options: ToolOptionsSpec): { own: PrefGroup | undefined; shared: SharedNode[] } {
  const entries = Object.keys(options.share ?? {});
  const inside = (path: string) => entries.some((entry) => entry.startsWith(`${path}.`));
  const made = new Set<PrefGroup>();
  const shared: SharedNode[] = [];
  const root: PrefGroup = { ...options.prefs, children: {} };
  const ownGroups = new Map<string, PrefGroup>([['', root]]);
  const sharedGroups = new Map<string, PrefGroup>();
  const parentOf = (key: string): [string, string] => {
    const dot = key.lastIndexOf('.');
    return [dot < 0 ? '' : key.slice(0, dot), key.slice(dot + 1)];
  };
  const keep = (node: PrefLeaf | PrefGroup, path: string): void => {
    const slot = toolOptionSlot(toolId, options, path);
    if (slot.owner !== toolId && Object.hasOwn(options.share ?? {}, path) && slot.key.includes('.')) {
      throw new Error(`toolOptionsPrefs: ${toolId}'s option "${path}" is kept under "${slot.key}", and a prefs store reads a "." there as a group`);
    }
    const [parent, last] = parentOf(slot.key);
    if (slot.owner === toolId) setOwn(ownGroups.get(parent)!.children, last, node);
    else if (parent === '') shared.push({ key: slot.key, node, path });
    else setOwn(sharedGroups.get(parent)!.children, last, node);
  };
  const walk = (group: PrefGroup, prefix: string): void => {
    for (const [key, node] of Object.entries(group.children)) {
      const path = prefix + key;
      if (key.includes('.')) {
        throw new Error(`toolOptionsPrefs: ${toolId}'s option "${path}" has a "." in its key, and a prefs store reads a "." there as a group`);
      }
      if (!isGroup(node) || !inside(path)) {
        keep(node, path);
        continue;
      }
      // Split: the group goes both where the tool keeps its own options and where its share puts it, each copy taking
      // the options kept there.
      const own: PrefGroup = { ...node, children: {} };
      made.add(own);
      ownGroups.set(path, own);
      const [parent, last] = parentOf(path);
      setOwn(ownGroups.get(parent)!.children, last, own);
      const slot = toolOptionSlot(toolId, options, path);
      if (slot.owner !== toolId) {
        const there: PrefGroup = { ...node, children: {} };
        made.add(there);
        keep(there, path);
        sharedGroups.set(slot.key, there);
      }
      walk(node, `${path}.`);
    }
  };
  walk(options.prefs, '');
  const pruned = (group: PrefGroup): boolean => {
    for (const [key, child] of Object.entries(group.children)) {
      if (isGroup(child) && made.has(child) && pruned(child)) Reflect.deleteProperty(group.children, key);
    }
    return Object.keys(group.children).length === 0;
  };
  return {
    own: pruned(root) ? undefined : root,
    shared: shared.filter(({ node }) => !(isGroup(node) && made.has(node) && pruned(node))),
  };
}

/** Where `toolId`'s option at a path is kept under `base`. */
const ownPlace = (toolId: string, options: ToolOptionsSpec, base: string) => (path: string): string => {
  const slot = toolOptionSlot(toolId, options, path);
  return joinedPath(base, `${slot.owner}.${slot.key}`);
};

/** Where every one of `tools` keeps its option at a path under `base`, if they share it. */
const sharedPlace = (tools: readonly SharingTool[], base: string) => (path: string): string | undefined => {
  const slots = tools.map((tool) => toolOptionSlot(tool.id, tool.options, path));
  const { owner, key } = slots[0]!;
  const one = owner === SHARED_TOOL_OPTIONS && slots.every((slot) => slot.owner === owner && slot.key === key);
  return one ? joinedPath(base, `${owner}.${key}`) : undefined;
};

/**
 * The prefs group `tools`' options are kept in: a group per tool holding its
 * own options, and a {@link SHARED_TOOL_OPTIONS} group holding each shared
 * key once, as the first tool naming it declares it, with the default the host
 * gives it. A shared number takes the widest bounds of the tools naming it, a
 * `step`, `scale` or bound read from the holder only where they agree, every
 * tool's `stops`, and `clearable` where any is; each tool reads it held to its own; a shared enum takes every tool's
 * options and is `clearable`, with no default, where any tool's is, and must be stored alike (one `encoding`, or
 * none) by every tool; a shared string takes the longest
 * `maxLength`; any other shared kind must be declared alike by every tool, wording aside. Throws where tools name one
 * shared key as leaves of different kinds or declare another kind differently, the host gives one a default no
 * tool naming it takes as it is or a default for a key no tool shares, or two tools of one id declare different options; tools of
 * one id that declare the same are placed once. A tool with no options of its own has no group, and a dotted id's group sits a level
 * down for each dot (`path.brush` in `path`), named for the segment until a tool of that id names it.
 *
 * An option a tool's own options name (in a number's `minAt` or `maxAt`, a condition, or an alias) is read from where
 * the schema keeps it, under `spec.base`. A shared option has no bound or condition that reads an option its tools
 * keep apart: one tool's would restrict what the others write. A shared alias is omitted if its target has no shared placement.
 */
export function toolOptionsPrefs(tools: Iterable<OptionedTool>, spec: ToolOptionsPrefsSpec = {}): PrefGroup {
  const children: Record<string, PrefLeaf | PrefGroup> = {};
  const shared: Record<string, PrefLeaf | PrefGroup> = {};
  const seen = new Map<string, ToolOptionsSpec>();
  const places = new WeakSet<object>();
  // Each shared key's node as every tool naming it declares it, which a host default is checked against.
  const declared = new Map<string, (PrefLeaf | PrefGroup)[]>();
  const naming = new Map<string, SharingTool[]>();
  const base = spec.base ?? '';
  for (const tool of tools) {
    const options = tool.options;
    if (!options) continue;
    checkToolOptionOwner(tool.id);
    const prior = seen.get(tool.id);
    if (prior && deepEqual(prior, options)) continue;
    if (prior) throw new Error(`toolOptionsPrefs: two tools named "${tool.id}" declare different options`);
    seen.set(tool.id, options);
    const split = splitToolOptions(tool.id, options);
    for (const { key, node, path } of split.shared) {
      setOwn(shared, key, Object.hasOwn(shared, key) ? widened(key, getOwn(shared, key)!, node) : node);
      declared.set(key, [...(declared.get(key) ?? []), node]);
      naming.set(key, [...(naming.get(key) ?? []), { id: tool.id, options, path }]);
    }
    if (split.own) {
      const place = { at: ownPlace(tool.id, options, base), group: '', placed: joinedPath(base, tool.id) };
      const group = placedGroup(split.own, place);
      if (group) placeToolGroup(children, tool.id, group, places);
    }
  }
  for (const [key, value] of Object.entries(spec.shared ?? {})) {
    const leaf = getOwn(shared, key);
    if (!leaf) throw new Error(`toolOptionsPrefs: the host gives a default for the shared option "${key}", which no tool names`);
    setOwn(shared, key, withHostDefault(key, leaf, declared.get(key) ?? [], value));
  }
  for (const [key, tools] of naming) {
    // A node lifted out of a group reads the options of that group as its siblings.
    const path = tools[0]!.path;
    const dot = path.lastIndexOf('.');
    const place = { at: sharedPlace(tools, base), group: dot < 0 ? '' : path.slice(0, dot), placed: joinedPath(base, SHARED_TOOL_OPTIONS) };
    const node = placedNode(getOwn(shared, key)!, place, path.slice(dot + 1), key);
    if (node) setOwn(shared, key, node);
    else Reflect.deleteProperty(shared, key);
  }
  if (Object.keys(shared).length > 0) {
    children[SHARED_TOOL_OPTIONS] = { name: 'Shared', description: 'Settings every tool naming them uses.', children: shared };
  }
  return { name: spec.name ?? 'Tools', description: spec.description ?? 'Each tool’s settings.', children };
}


function subtree(values: Record<string, unknown>, base: string): Record<string, unknown> | undefined {
  let at: unknown = values;
  for (const part of base ? base.split('.') : []) at = at && typeof at === 'object' ? getOwn(at as Record<string, unknown>, part) : undefined;
  return at && typeof at === 'object' ? (at as Record<string, unknown>) : undefined;
}

const NONE: Readonly<Record<string, unknown>> = Object.freeze({});

/**
 * Tool option values kept in `store` under `base`, each owner's at
 * `<base>.<owner>.<key>`: the layout {@link toolOptionsPrefs} makes. The
 * store's schema decides each default, so a shared key nobody set reads the
 * default the host gave it.
 */
export function prefsToolOptionValues(store: ToolOptionPrefsStore, base: string): ToolOptionValues {
  // Each owner's subtree as last read, and the answer given for it: only owners the store holds values for, and no
  // more of the store than their own subtree, so the cache is bounded by what the store holds.
  const cache = new Map<string, { held: unknown; out: Readonly<Record<string, unknown>> }>();
  return {
    get(owner) {
      const tree = subtree(store.values(), base);
      // The store nests a dotted name, so a tool id `a.b` is kept at `a` → `b`.
      const held = tree && subtree(tree, owner);
      if (!held) {
        cache.delete(owner);
        return NONE;
      }
      const hit = cache.get(owner);
      if (hit?.held === held) return hit.out;
      // An unchanged answer keeps its identity, so a subscriber comparing it sees no change.
      const out = hit && deepEqual(hit.out, held) ? hit.out : (held as Readonly<Record<string, unknown>>);
      cache.set(owner, { held, out });
      return out;
    },
    set: (owner, key, value) => store.set(joinedPath(base, `${owner}.${key}`), value),
    ...(store.batch ? { batch: (write) => store.batch!(write) } : {}),
    subscribe: (listener) => store.subscribe(listener),
  };
}
