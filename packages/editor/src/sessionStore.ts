import { createPart } from '@weasel-js/registry';
import { localStorageAdapter, openRecordsSync, type OwnedRecordCache, type RecordCache } from '@weasel-js/storage';
import { inTurn, type SessionTurns } from './sessionTurns';

/** One stored entry: its key and the value it holds. A value JSON reads back as itself, so that every storage
 *  adapter keeps it exactly; core's `encodeSnapshot` makes one of a snapshot holding typed arrays. */
export type SessionEntry = readonly [key: string, value: unknown];

/** One record: the cache holding it and its name there. */
export interface SessionSlot {
  readonly records: RecordCache;
  readonly name: string;
}

/** Each key's record in `records`, or, with none, in a cache of its own over `localStorage` opened on the key's first
 *  use, its name the key. `close` closes the caches it opened. */
export interface SessionSlots {
  slot(key: string): SessionSlot;
  close(): Promise<void>;
}

export function sessionSlots(records?: RecordCache): SessionSlots {
  if (records) return { slot: (name) => ({ records, name }), close: async () => {} };
  const opened = new Map<string, OwnedRecordCache>();
  return {
    slot: (key) => {
      let local = opened.get(key);
      if (!local) {
        local = openRecordsSync({ storage: localStorageAdapter, prefix: key, retryMs: false });
        localCaches.add(local);
        opened.set(key, local);
      }
      return { records: local, name: '' };
    },
    close: async () => {
      const caches = [...opened.values()];
      opened.clear();
      await Promise.all(caches.map((c) => c.close()));
    },
  };
}

function withSlot<T>(key: string, records: RecordCache | undefined, run: (slot: SessionSlot) => T): T {
  const slots = sessionSlots(records);
  try {
    return run(slots.slot(key));
  } finally {
    void slots.close();
  }
}

/**
 * The entry under `key` read through `read`, or `fallback()` when there is none, when its records could not be read,
 * or when `read` throws on what is there. `read` is handed a copy, free to change. An entry `read` throws on is copied
 * to `<key>:unreadable`, or `:2`, `:3` and on after it while an earlier one holds that name, with a `console.error`, and until that copy has landed {@link writeSession} and `useAutosave`
 * refuse to write over or remove `key`, answering false and trying the copy again on each save: like a failed
 * {@link writeSession}, a failed read does not cost the stored document. `records` is where the entries are kept, a
 * cache opened before the read; without it, `localStorage`, under `key` itself.
 */
export function readStored<T>(key: string, read: (value: unknown) => T, fallback: () => T, records?: RecordCache): T {
  return withSlot(key, records, (slot) => readSlot(slot, read, fallback));
}

/** {@link readStored} of one record. */
export function readSlot<T>(slot: SessionSlot, read: (value: unknown) => T, fallback: () => T): T {
  const { records, name } = slot;
  if (!records.has(name)) return fallback();
  const value = records.get(name);
  try {
    return read(structuredClone(value));
  } catch (err) {
    keepUnreadable(slot, value, err);
    return fallback();
  }
}

const UNREADABLE = ':unreadable';
/** Where `value`, read from `slot` and found unreadable, is kept aside: `<name>:unreadable`, or `:2`, `:3` and on after
 *  it while an earlier unreadable entry holds that name. */
function asideOf({ records, name }: SessionSlot, value: unknown): SessionSlot {
  const base = `${name}${UNREADABLE}`;
  let aside = base;
  for (let n = 2; records.has(aside) && !records.sameStored(records.get(aside), value); n++) aside = `${base}:${n}`;
  return { records, name: aside };
}
const keyOf = ({ records, name }: SessionSlot): string => `${records.prefix}${name}`;

/** Whether `key` is where {@link readStored} keeps an unreadable entry aside, not an entry of its own. */
export const isUnreadableKey = (key: string): boolean => /:unreadable(?::\d+)?$/.test(key);

// The unreadable entries not yet known to be kept aside, each by the cache it was read from and its name there, and
// its value. One read through `sessionSlots`' own `localStorage` caches is held by its key, since every call opens
// caches of its own.
const localCaches = new WeakSet<RecordCache>();
const localHeld = new Map<string, unknown>();
const recordsHeld = new WeakMap<RecordCache, Map<string, unknown>>();
const heldOf = (slot: SessionSlot): { held: Map<string, unknown>; at: string } =>
  localCaches.has(slot.records)
    ? { held: localHeld, at: keyOf(slot) }
    : { held: recordsHeld.get(slot.records) ?? new Map(), at: slot.name };

function hold(slot: SessionSlot, value: unknown): void {
  const { held, at } = heldOf(slot);
  held.set(at, value);
  if (!localCaches.has(slot.records)) recordsHeld.set(slot.records, held);
}

/** Let go of `value`, held for `slot`, unless something else is held there since. */
function release(slot: SessionSlot, value: unknown): void {
  const { held, at } = heldOf(slot);
  if (held.has(at) && slot.records.sameStored(held.get(at), value)) held.delete(at);
}

const keptAside = (aside: SessionSlot, value: unknown): boolean =>
  !aside.records.pending(aside.name) && aside.records.sameStored(aside.records.get(aside.name), value);

function keepUnreadable(slot: SessionSlot, value: unknown, err: unknown): void {
  const aside = asideOf(slot, value);
  if (keptAside(aside, value)) {
    release(slot, value);
    return;
  }
  hold(slot, value);
  if (!aside.records.writable) {
    console.error(`weasel: the entry under "${keyOf(slot)}" could not be read, and could not be kept aside`, err);
    return;
  }
  if (!aside.records.sameStored(aside.records.get(aside.name), value)) {
    aside.records.set(aside.name, value);
    console.error(
      `weasel: the entry under "${keyOf(slot)}" could not be read; it is being kept under "${keyOf(aside)}", and nothing is saved over it until it is`,
      err,
    );
  }
  void aside.records.flush().then(() => {
    if (keptAside(aside, value)) release(slot, value);
  });
}

/** Whether `doc`, a document or a dependent, may be written: true unless it holds an entry {@link readStored} could not read whose copy aside has
 *  not landed, which is tried again here first. Answers at once, not as a promise, when nothing is held, so the save
 *  starts its write in the same tick, as one on `pagehide` must. */
function secureUnreadable(doc: SessionSlot): Promise<boolean> | true {
  const { held, at } = heldOf(doc);
  if (!held.has(at)) return true;
  const value = held.get(at);
  const aside = asideOf(doc, value);
  const done = (): true => {
    release(doc, value);
    return true;
  };
  // Written over by someone else since: there is nothing left here to keep.
  if (!doc.records.sameStored(doc.records.has(doc.name) ? doc.records.get(doc.name) : undefined, value)) return done();
  if (keptAside(aside, value)) return done();
  return (async () => {
    if (aside.records.writable && !aside.records.sameStored(aside.records.get(aside.name), value)) aside.records.set(aside.name, value);
    if (aside.records.pending(aside.name)) await aside.records.flush();
    if (aside.records.writable && keptAside(aside, value)) return done();
    console.error(`weasel: the unreadable entry under "${keyOf(doc)}" could not be kept under "${keyOf(aside)}"; it is not saved over`);
    return false;
  })();
}

/** {@link secureUnreadable} of every slot a save writes over or removes. */
function secureAll(slots: readonly SessionSlot[]): Promise<boolean> | true {
  const waits = slots.map(secureUnreadable).filter((secured) => secured !== true);
  return waits.length === 0 ? true : Promise.all(waits).then((all) => all.every(Boolean));
}

/** Flush the caches holding `slots`, and answer whether each slot's write landed: a write of another record in one
 *  of those caches failing does not count against them. */
async function flushAll(slots: readonly SessionSlot[], immediate = false): Promise<boolean> {
  const byCache = new Map<RecordCache, string[]>();
  for (const { records, name } of slots) {
    const names = byCache.get(records) ?? [];
    names.push(name);
    byCache.set(records, names);
  }
  const results = await Promise.all([...byCache].map(async ([records, names]) => {
    const landed = await records.flush({ immediate, names });
    return records.writable && (landed || names.every((name) => !records.pending(name)));
  }));
  return results.every(Boolean);
}

const ABSENT = Symbol('absent');
const stateOf = ({ records, name }: SessionSlot): unknown => (records.has(name) ? records.get(name) : ABSENT);

/** Set `slot` to `next`, `ABSENT` to delete, unless something has changed it since it was left at `left`: a later
 *  save's value is never written over with an older one. */
function replace(slot: SessionSlot, left: unknown, next: unknown): void {
  if (stateOf(slot) !== left) return;
  if (next === ABSENT) slot.records.delete(slot.name);
  else slot.records.set(slot.name, next);
}

// The last save to each document, by the cache holding it and its name there, or, for `sessionSlots`' own
// `localStorage` caches, by its key: each save waits for the one before it, start to finish.
const savesIn = createPart((_records: RecordCache): SessionTurns => new Map());
const localSaves: SessionTurns = new Map();
const savesOf = (doc: SessionSlot): { saves: SessionTurns; at: string } =>
  localCaches.has(doc.records) ? { saves: localSaves, at: keyOf(doc) } : { saves: savesIn(doc.records), at: doc.name };

const explicit = { autosave: false, immediate: false, overlap: false };

/**
 * {@link writeSession} into the records `slotOf` names for each key. The dependents are removed before the document
 * is written and written once it has landed, so storage that writes each record on its own, as IndexedDB does, never
 * holds a dependent beside a document it was not saved with, even when the page goes away partway. When a dependent
 * cannot be removed, nothing is written over the document and the answer is false. Saves to one document run one at
 * a time, in the order they were called.
 */
export async function writeSlots(
  slotOf: (key: string) => SessionSlot,
  primary: SessionEntry,
  dependents: readonly SessionEntry[] = [],
): Promise<boolean> {
  const doc = slotOf(primary[0]);
  const { saves, at } = savesOf(doc);
  return (await inTurn(saves, at, (current) => writeNow(doc, slotOf, primary, dependents, current), explicit)) ?? false;
}

async function writeNow(
  doc: SessionSlot,
  slotOf: (key: string) => SessionSlot,
  primary: SessionEntry,
  dependents: readonly SessionEntry[],
  current: () => boolean,
  immediate = false,
  pairedLeave = false,
): Promise<boolean> {
  if (!doc.records.writable) return false;
  const deps = dependents.map(([key, value]) => [slotOf(key), value] as const);
  const depSlots = deps.map(([slot]) => slot);
  const secured = secureAll([doc, ...depSlots]);
  if (secured !== true && !(await secured)) return false;
  if (!current()) return false;
  const before = [doc, ...depSlots].map((slot) => [slot, stateOf(slot)] as const);
  if (!pairedLeave) for (const slot of depSlots) slot.records.delete(slot.name);
  if (!pairedLeave && depSlots.some((slot) => slot.records.pending(slot.name))
    && !(await flushAll(depSlots, immediate))) {
    if (!current()) return false;
    // An old dependent may still be stored: writing the document now could leave it beside the new one.
    for (const [slot, was] of before) if (slot !== doc) replace(slot, ABSENT, was);
    await flushAll(depSlots, immediate);
    return false;
  }
  if (!current()) return false;
  const next = primary[1] === undefined ? ABSENT : primary[1];
  replace(doc, stateOf(doc), next);
  if (!(await flushAll([doc], immediate))) {
    if (!current()) return false;
    // Put back what was there, so a retry of the write that failed never lands the document without its dependents.
    for (const [slot, was] of before) replace(slot, slot === doc ? next : ABSENT, was);
    await flushAll([doc, ...depSlots], immediate);
    return false;
  }
  if (!current()) return true;
  if (deps.length === 0 || next === ABSENT) return true;
  for (const [slot, value] of deps) {
    const previous = pairedLeave ? before.find(([saved]) => saved === slot)?.[1] : ABSENT;
    replace(slot, previous, value === undefined ? ABSENT : value);
  }
  if (!(await flushAll(depSlots, immediate))) {
    if (!current()) return false;
    for (const [slot, value] of deps) replace(slot, value, ABSENT);
    await flushAll(depSlots, immediate);
  }
  return true;
}

/**
 * Write a document and the entries that depend on it, such as its undo stacks, best-effort. A document value of
 * `undefined` removes the document and its dependents, writing none of them, and a dependent's removes that
 * dependent. One {@link readStored} could not read is neither written over nor removed until its copy aside has
 * landed. Saves of one document run one at a time, in the order they were called. A dependent that fails to save
 * after its document did is removed along with the other dependents, because an older undo stack would replay
 * against the wrong document. When the document itself fails, the previous document and its dependents are put back
 * as they were. Resolves whether the document was saved. `records` is where the entries are kept; without it,
 * `localStorage`, under the keys themselves.
 */
export async function writeSession(
  primary: SessionEntry,
  dependents: readonly SessionEntry[] = [],
  records?: RecordCache,
): Promise<boolean> {
  if (records) return writeSlots(sessionSlots(records).slot, primary, dependents);
  return (await saveLocal(primary, dependents, explicit)) ?? false;
}

/** A capture enters the same slot queue as explicit writes, including across editor lifetimes. */
export async function writeAutosave(
  primary: SessionEntry, dependents: readonly SessionEntry[], records: RecordCache | undefined,
  immediate: boolean, paired: boolean,
): Promise<boolean | undefined> {
  const overlap = paired || dependents.length === 0;
  const mode = { autosave: true, immediate: immediate && overlap, overlap };
  if (!records) return saveLocal(primary, dependents, { ...mode, immediate: false });
  const { slot } = sessionSlots(records);
  const doc = slot(primary[0]);
  const { saves, at } = savesOf(doc);
  return inTurn(saves, at, (current) => writeNow(doc, slot, primary, dependents, current, true, paired && mode.immediate), mode);
}

function saveLocal(
  primary: SessionEntry, dependents: readonly SessionEntry[],
  mode: { autosave: boolean; immediate: boolean; overlap: boolean },
): Promise<boolean | undefined> {
  // Each set of local caches opens after the previous save has finished.
  return inTurn(localSaves, primary[0], async (current) => {
    const slots = sessionSlots();
    try {
      return await writeNow(slots.slot(primary[0]), slots.slot, primary, dependents, current);
    } finally {
      await slots.close();
    }
  }, mode);
}
