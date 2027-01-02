import { getOwn, isPlainObject, setOwn } from '@weasel-js/registry';
import { type SerializedHistory, type SerializedHistoryEntry, type SerializedOp } from '@weasel-js/history';
import { readLocal, sameStored, writeLocal } from '@weasel-js/storage';
import { carry } from './carry';
import { SWAP, type DraftStorage } from './document';
import { isPrefLeaf, type PrefLeaf } from '../index';
import { childrenOf, joinPath, nodeAt, ownChildrenOf, ownSlotOf, slotOf, type ChildMap, type SchemaNode, type SchemaRoot } from './schemaEdit';
import { containsCode, flatten, overridesOf, STUB } from './schemaExport';
import { findType, NO_TYPES, type PrefTypes } from './types';

export { SWAP, type DraftStorage };

/** A schema as storage can hold it, when it was saved, and the steps that led to it. */
export interface StoredDraft {
  savedAt: number;
  schema: unknown;
  /** The source the draft was an edit of, to tell the reader's changes from the source's own since. */
  source?: unknown;
  steps?: StoredSteps;
}

/** A draft as an editor opens it. */
export interface OpenedDraft<R extends SchemaRoot> {
  savedAt: number;
  schema: R;
  /** The steps around it, when they were kept and still read. */
  stacks: SerializedHistory | null;
  /**
   * How the draft met the source it opens on: saved against this `same` one; `carried` onto it from another, the
   * reader's edits kept; or of a source `unknown`, when nothing can tell their edits from the source's changes.
   */
  met: 'same' | 'carried' | 'unknown';
}

/** What a {@link SWAP} op carries: the schema it leaves and the one it makes. */
export interface SwapArgs<R extends SchemaRoot = SchemaRoot> {
  before: R;
  after: R;
}

/**
 * An editor's undo and redo steps as storage can hold them. Every step holds two whole schemas and its neighbours
 * hold the same ones, so each is written once in `schemas`, `null` standing for the source, and a step names its
 * two by index.
 */
export interface StoredSteps {
  schemas: unknown[];
  /** Which of `schemas` the editor stood on. */
  current: number;
  stacks: SerializedHistory;
}

/** How many steps back a draft keeps, and as many forward. Each costs a schema's worth of storage. */
export const STEPS_KEPT = 20;

/** Stands for an attribute that holds code: where the source schema keeps the same value. */
export const FROM = '$from';
/** Stands for {@link STUB}, which no source holds. */
const NEW = '$stub';
/** Stands for a number JSON has no word for. */
const NUM = '$num';
/** Stands for a bigint, which JSON cannot write. */
const BIG = '$bigint';

/** Stands for a leaf made from a registered type: the type's name, beside what the leaf sets over it. */
const TYPE = '$type';
/** The attributes such a leaf has removed that its type holds. */
const UNSET = '$unset';
/** Wraps a plain object that holds one of these keys itself, so it reads back as data and not as a marker. */
export const DATA = '$data';
const MARKERS: readonly string[] = [FROM, NEW, NUM, BIG, TYPE, UNSET, DATA];

/** Where the source keeps a value: a node's path, then the attribute, then the keys down into it. */
type Origin = readonly [path: string | null, ...keys: string[]];

interface Packing {
  origins: Map<unknown, Origin>;
  source: SchemaRoot;
  nodes: ReadonlyMap<SchemaNode, string>;
  types: PrefTypes;
}

/** The leaf a list or a map holds in `item`, which packs as a leaf of its own. */
const isEntry = (node: SchemaNode, key: string, value: unknown): value is PrefLeaf =>
  key === 'item' && isPrefLeaf(node) && (node.kind === 'list' || node.kind === 'map') && isPlainObject(value);

/** Every code-holding attribute of `root`, by the value it holds. */
function codeOrigins(root: SchemaRoot): Map<unknown, Origin> {
  const out = new Map<unknown, Origin>();
  const index = (value: unknown, at: Origin, seen: Set<unknown>): void => {
    if (seen.has(value) || !containsCode(value)) return;
    seen.add(value);
    if (!out.has(value)) out.set(value, at);
    if (isPlainObject(value) || Array.isArray(value)) {
      for (const [key, child] of Object.entries(value)) index(child, [...at, key], seen);
    }
  };
  const attrs = (node: SchemaNode, at: Origin): void => {
    for (const [key, value] of Object.entries(node)) index(value, [...at, key], new Set());
  };
  const walk = (node: SchemaNode, path: string | null): void => {
    attrs(node, [path]);
    for (const [key, child] of Object.entries(childrenOf(node) ?? {})) walk(child, joinPath(path, key));
  };
  walk(root, null);
  return out;
}

/** `fields`, wrapped when one of its keys is a marker, so it reads back as data and not as what the marker stands for. */
const escaped = (fields: Record<string, unknown>): unknown => (MARKERS.some((m) => Object.hasOwn(fields, m)) ? { [DATA]: fields } : fields);

function valueAt(source: SchemaRoot, [path, ...keys]: Origin): unknown {
  let held: unknown = nodeAt(source, path);
  for (const key of keys) held = held == null ? undefined : getOwn(held as Record<string, unknown>, key);
  return held;
}

function pack(value: unknown, ctx: Packing, at: Origin, ancestors = new Set<unknown>()): unknown {
  if (value === STUB) return { [NEW]: true };
  if (containsCode(value)) {
    const exact = valueAt(ctx.source, at) === value ? at : ctx.origins.get(value);
    if (exact) return { [FROM]: exact };
    if (ancestors.has(value) || (!Array.isArray(value) && !isPlainObject(value))) {
      return valueAt(ctx.source, at) === undefined ? undefined : { [FROM]: at };
    }
  }
  if (typeof value === 'number' && !Number.isFinite(value)) return { [NUM]: String(value) };
  if (typeof value === 'bigint') return { [BIG]: String(value) };
  if (Array.isArray(value) || isPlainObject(value)) {
    ancestors.add(value);
    const packed = Array.isArray(value)
      ? value.map((v, i) => pack(v, ctx, [...at, String(i)], ancestors))
      : escaped(Object.fromEntries(Object.entries(value).map(([k, v]) => [k, pack(v, ctx, [...at, k], ancestors)])));
    ancestors.delete(value);
    return packed;
  }
  return value;
}

function packing(source: SchemaRoot, types: PrefTypes): Packing {
  return { source, types, origins: codeOrigins(source), nodes: new Map([...flatten(source)].map(([path, node]) => [node, path])) };
}

/** A node's own attributes, or a list's entry's: `at` is where the source would keep them. */
function packAttrs(node: SchemaNode, at: Origin, ctx: Packing): Record<string, unknown> {
  const type = isPrefLeaf(node) ? findType(ctx.types, node.type) : undefined;
  const attr = (key: string, value: unknown): unknown =>
    (isEntry(node, key, value) ? packAttrs(value, [...at, key], ctx) : pack(value, ctx, [...at, key]));
  if (!type) return Object.fromEntries(Object.entries(node).map(([key, value]) => [key, attr(key, value)]));
  // The type's own code needs no place in the source: it comes back with the type.
  const set = Object.entries(overridesOf(node as PrefLeaf, type));
  const unset = set.filter(([, value]) => value === undefined).map(([key]) => key);
  return {
    [TYPE]: type.type,
    kind: type.kind,
    ...Object.fromEntries(set.filter(([, value]) => value !== undefined).map(([key, value]) => [key, attr(key, value)])),
    ...(unset.length > 0 ? { [UNSET]: unset } : {}),
  };
}

function packNode(node: SchemaNode, path: string | null, ctx: Packing): unknown {
  const kids = ownChildrenOf(node);
  const own = nodeAt(ctx.source, path) === node ? path : ctx.nodes.get(node) ?? path;
  const out = packAttrs(node, [own], ctx);
  const fields = (held: ChildMap) => escaped(Object.fromEntries(Object.entries(held).map(([k, child]) => [k, packNode(child, joinPath(path, k), ctx)])));
  if (kids) out[ownSlotOf(node)!] = fields(kids);
  // A leaf made from a type writes its entry only where it differs from the type's, which brings back the rest.
  else if (slotOf(node) === 'item' && isPlainObject(out.item)) out.item.children = fields(childrenOf(node)!);
  return out;
}

/**
 * `schema` as JSON can hold it: an attribute holding code is written as where `source` keeps that value, and a
 * leaf made from one of `types` as the type's name and what the leaf sets over it.
 */
export function packDraft(schema: SchemaRoot, source: SchemaRoot, types: PrefTypes = NO_TYPES): unknown {
  return packNode(schema, null, packing(source, types));
}

/** The nearest `keep` steps each way of `stacks`, whose ops are all {@link SWAP}s, and the schema they stand on. */
export function packSteps(stacks: SerializedHistory, current: SchemaRoot, source: SchemaRoot, keep = STEPS_KEPT, types: PrefTypes = NO_TYPES): StoredSteps {
  const ctx: Packing = packing(source, types);
  const schemas: unknown[] = [];
  const seen = new Map<SchemaRoot, number>();
  const index = (schema: SchemaRoot): number => {
    const known = seen.get(schema);
    if (known !== undefined) return known;
    seen.set(schema, schemas.length);
    return schemas.push(schema === source ? null : packNode(schema, null, ctx)) - 1;
  };
  const ops = (list: readonly SerializedOp[]): SerializedOp[] => list.map((op) => {
    const { before, after } = op.args as SwapArgs;
    return { name: op.name, args: { before: index(before), after: index(after) } };
  });
  const entry = (e: SerializedHistoryEntry): SerializedHistoryEntry => ({ ...e, forwardOps: ops(e.forwardOps), baseOps: ops(e.baseOps) });
  // Both stacks end on the step nearest where the editor stands.
  const near = (list: readonly SerializedHistoryEntry[]) => (keep > 0 ? list.slice(-keep) : []).map(entry);
  return {
    current: index(current),
    stacks: { version: 1, undoStack: near(stacks.undoStack), redoStack: near(stacks.redoStack), nextEntryId: stacks.nextEntryId, droppedEntries: 0 },
    schemas,
  };
}

function unpack(value: unknown, source: SchemaRoot, types: PrefTypes): unknown {
  if (Array.isArray(value)) return value.map((v) => unpack(v, source, types));
  if (!isPlainObject(value)) return value;
  if (Object.hasOwn(value, DATA)) return unpackFields(value[DATA], source, types);
  if (Object.hasOwn(value, NUM)) return Number(value[NUM]);
  if (Object.hasOwn(value, BIG)) return BigInt(value[BIG] as string);
  if (Object.hasOwn(value, NEW)) return STUB;
  if (Object.hasOwn(value, FROM)) {
    return valueAt(source, value[FROM] as Origin);
  }
  const out = unpackFields(value, source, types, [TYPE, UNSET]);
  if (!Object.hasOwn(value, TYPE)) return out;
  const name = value[TYPE] as string;
  // A type the host no longer registers leaves a leaf of that name, holding only what the draft set on it.
  const leaf: Record<string, unknown> = { name, description: '', default: undefined, ...findType(types, name), ...out, type: name };
  for (const key of (value[UNSET] as string[] | undefined) ?? []) delete leaf[key];
  return leaf;
}

function unpackFields(value: unknown, source: SchemaRoot, types: PrefTypes, skip: readonly string[] = []): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!isPlainObject(value)) return out;
  for (const [k, v] of Object.entries(value)) {
    if (skip.includes(k)) continue;
    const next = unpack(v, source, types);
    // Code the source no longer holds is dropped with its attribute, as an attribute never set.
    if (next !== undefined) setOwn(out, k, next);
  }
  return out;
}

/** The schema {@link packDraft} wrote, its code taken back from `source` and its typed leaves from `types`. */
export function unpackDraft<R extends SchemaRoot>(packed: unknown, source: R, types: PrefTypes = NO_TYPES): R {
  return unpack(packed, source, types) as R;
}

/** The steps {@link packSteps} wrote, each op holding its schemas again; `null` when they do not read as steps. */
export function unpackSteps<R extends SchemaRoot>(stored: StoredSteps, source: R, types: PrefTypes = NO_TYPES): { current: R; stacks: SerializedHistory } | null {
  try {
    const schemas = stored.schemas.map((packed) => (packed === null ? source : unpackDraft(packed, source, types)));
    const live = (i: unknown): R => {
      const schema = Number.isInteger(i) && (i as number) >= 0 ? schemas[i as number] : undefined;
      if (!isPlainObject(schema)) throw new Error('no such schema');
      return schema;
    };
    const ops = (list: readonly SerializedOp[]): SerializedOp[] => list.map((op) => {
      const { before, after } = op.args as { before: number; after: number };
      return { name: op.name, args: { before: live(before), after: live(after) } satisfies SwapArgs<R> };
    });
    const entry = (e: SerializedHistoryEntry): SerializedHistoryEntry => ({ ...e, forwardOps: ops(e.forwardOps), baseOps: ops(e.baseOps) });
    const { stacks } = stored;
    return {
      current: live(stored.current),
      stacks: { ...stacks, undoStack: stacks.undoStack.map(entry), redoStack: stacks.redoStack.map(entry), branches: [] },
    };
  } catch {
    return null;
  }
}

/**
 * `stored` with its schemas carried by `onto`, and every step naming the first of those that carried to the same
 * schema, so steps that carrying made alike share one again.
 */
function carrySteps(stored: StoredSteps, onto: (packed: unknown) => unknown): StoredSteps {
  const schemas = stored.schemas.map((packed) => (packed === null ? null : onto(packed)));
  const first = schemas.map((s) => schemas.findIndex((t) => t === s || (t !== null && s !== null && sameStored(t, s))));
  const at = (i: unknown): unknown => (Number.isInteger(i) ? first[i as number] ?? i : i);
  const ops = (list: readonly SerializedOp[]): SerializedOp[] => list.map((op) => {
    const { before, after } = op.args as { before: unknown; after: unknown };
    return { ...op, args: { before: at(before), after: at(after) } };
  });
  const entry = (e: SerializedHistoryEntry): SerializedHistoryEntry => ({ ...e, forwardOps: ops(e.forwardOps), baseOps: ops(e.baseOps) });
  const { stacks } = stored;
  return { schemas, current: at(stored.current) as number, stacks: { ...stacks, undoStack: stacks.undoStack.map(entry), redoStack: stacks.redoStack.map(entry) } };
}

/** {@link unpackSteps} over the steps saved beside a draft, carried by `onto` first when the source `moved`. */
function openSteps<R extends SchemaRoot>(stored: StoredSteps, onto: (packed: unknown) => unknown, moved: boolean, source: R, types: PrefTypes) {
  try {
    return unpackSteps(moved ? carrySteps(stored, onto) : stored, source, types);
  } catch {
    return null;
  }
}

/** Whether every step of `stacks` leaves `source` as it found it. */
function standsStill(stacks: SerializedHistory, source: SchemaRoot): boolean {
  const still = (e: SerializedHistoryEntry) => e.forwardOps.every((op) => {
    const { before, after } = op.args as SwapArgs;
    return before === source && after === source;
  });
  return stacks.undoStack.every(still) && stacks.redoStack.every(still);
}

/** `unit`, a leaf's, naming its decimal places `places` where one saved before 2026-11-17 named them `precision`. */
function upgradeUnit(unit: unknown): unknown {
  if (!isPlainObject(unit) || !Object.hasOwn(unit, 'precision') || Object.hasOwn(unit, 'places')) return unit;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(unit)) setOwn(out, key === 'precision' ? 'places' : key, value);
  return out;
}

/** `fields`, a packed map of nodes, with `fn` applied to each, wrapped again where {@link escaped} wrapped it. */
function eachPacked(fields: unknown, fn: (node: unknown) => unknown): unknown {
  if (!isPlainObject(fields)) return fields;
  const held = Object.hasOwn(fields, DATA) ? fields[DATA] : fields;
  if (!isPlainObject(held)) return fields;
  const out: Record<string, unknown> = {};
  for (const [key, node] of Object.entries(held)) setOwn(out, key, fn(node));
  return held === fields ? out : { [DATA]: out };
}

/**
 * `packed`, a schema {@link packDraft} wrote, as it would be written now. A stored schema carries no version, so each
 * node's own `unit` is read for an old shape; nothing a node holds as data, such as its `meta` or `default`, is.
 */
export function upgradePacked(packed: unknown): unknown {
  if (!isPlainObject(packed)) return packed;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(packed)) {
    const upgraded = key === 'unit' ? upgradeUnit(value)
      : key === 'children' || key === 'members' || key === 'variants' ? eachPacked(value, upgradePacked)
      : key === 'item' ? upgradePacked(value)
      : value;
    setOwn(out, key, upgraded);
  }
  return out;
}

/** `stored`, a draft as storage holds it, with each schema in it as {@link upgradePacked} gives. */
function upgradeDraft(stored: unknown): unknown {
  if (!isPlainObject(stored)) return stored;
  const steps = stored.steps;
  return {
    ...stored,
    schema: upgradePacked(stored.schema),
    ...(Object.hasOwn(stored, 'source') ? { source: upgradePacked(stored.source) } : {}),
    ...(isPlainObject(steps) && Array.isArray(steps.schemas) ? { steps: { ...steps, schemas: steps.schemas.map(upgradePacked) } } : {}),
  };
}

/** The draft saved under `key`; `null` when there is none, or storage cannot be read. */
function readDraft(key: string, storage?: DraftStorage): StoredDraft | null {
  const draft = upgradeDraft(readLocal(key, storage));
  return isPlainObject(draft) && typeof draft.savedAt === 'number' && isPlainObject(draft.schema) ? (draft as unknown as StoredDraft) : null;
}

/**
 * The draft saved under `key`, as an edit of `source`: one saved against a different source is carried onto this
 * one, so only what the reader changed still differs from it, and a schema it carries to the source is the source
 * itself. `null` when there is no draft, storage cannot be read, or carrying it leaves nothing the source does not
 * already say, in the schema and in every step; that last one is removed.
 */
export function openDraft<R extends SchemaRoot>(key: string, source: R, storage?: DraftStorage, types: PrefTypes = NO_TYPES): OpenedDraft<R> | null {
  const draft = readDraft(key, storage);
  if (!draft) return null;
  const now = JSON.parse(JSON.stringify(packDraft(source, source, types))) as unknown;
  const moved = draft.source !== undefined && !sameStored(draft.source, now);
  const onto = (packed: unknown): unknown => {
    const carried = carry(packed, draft.source, now);
    return sameStored(carried, now) ? null : carried;
  };
  const schema = moved ? onto(draft.schema) : draft.schema;
  const steps = draft.steps && openSteps(draft.steps, onto, moved, source, types);
  if (moved && schema === null && (!steps || standsStill(steps.stacks, source))) {
    dropDraft(key, storage);
    return null;
  }
  return {
    savedAt: draft.savedAt,
    schema: steps ? steps.current : schema === null ? source : unpackDraft(schema, source, types),
    stacks: steps ? steps.stacks : null,
    met: moved ? 'carried' : draft.source === undefined ? 'unknown' : 'same',
  };
}

/**
 * Save `schema` under `key` with the steps around it. A browser short of room is asked again for half the steps,
 * down to the schema alone; one that refuses storage keeps nothing.
 */
export function saveDraft(key: string, schema: SchemaRoot, source: SchemaRoot, stacks: SerializedHistory, savedAt: number, storage?: DraftStorage, types: PrefTypes = NO_TYPES): void {
  const packed = packDraft(schema, source, types);
  for (let keep = STEPS_KEPT; ; keep >>= 1) {
    const draft: StoredDraft = { savedAt, schema: packed, source: packDraft(source, source, types), ...(keep > 0 ? { steps: packSteps(stacks, schema, source, keep, types) } : {}) };
    // Private windows and full quotas refuse it; the editor goes on with what was kept before.
    if (writeLocal(key, draft, storage) || keep === 0) return;
  }
}

/** Remove the draft under `key`. */
export function dropDraft(key: string, storage?: DraftStorage): void {
  writeLocal(key, undefined, storage);
}
