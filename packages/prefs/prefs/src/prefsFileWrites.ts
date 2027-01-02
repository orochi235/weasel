// Writes to a settings file: those made together sent as one, and each put in
// the file as it is at that moment, whoever changed it since.

import { mkdirSync, statSync } from 'node:fs';
import { dirname } from 'node:path';
import { after } from '@weasel-js/registry';
import { toJson } from '@weasel-js/storage';
import { isUnchanged, linkedFrom, parsed, readFile, refuseReadOnly, replaceFile, sweepLeft, syncDirectory } from './prefsFileDisk';
import { type LockHold, locked, lockHolder } from './prefsFileLock';
import { isVersionKey, layerKeysIn, layerRecordsIn, valuesToWrite } from './prefsFileRecords';
import { type LastSeen, valuesOf } from './prefsFileSeen';
import { NEW_TEXT, parseFileText, withEntries } from './prefsFileText';

/** How long after hearing of a change the file is read, so that one made in several steps is read once. A file that is
 *  gone for as long again is a missing one, and not one an editor is putting back. */
export const SETTLE_MS = 50;
/** How long a write waits for a lock another process holds. */
const LOCK_WAIT_MS = 5000;
/** The longest wait between two tries for it, each of a random length, so that processes waiting together fall out of step. */
const LOCK_TRY_MS = 30;
/** How often a write starts again because the file was saved, or its lock taken over, while it was being made. */
const MOST_TRIES = 20;

export const pause = (ms: number): Promise<void> => new Promise((done) => { after(ms, done); });

/** A layer whose records are brought up to date by the writes made for it. */
export interface AmendedLayer {
  prefix: string;
  /** What to change of the records found under the prefix, by their names there, `undefined` deleting one. Of those
   *  `written`, what it answers is stored instead. Throws where nothing may be written beside them. */
  amend: (found: ReadonlyMap<string, unknown>, written: ReadonlyMap<string, unknown>) => Iterable<readonly [name: string, record: unknown]>;
}

/** A record to store under a key, `undefined` to delete it. */
export interface FileWrite {
  key: string;
  record: unknown;
  layer?: AmendedLayer;
}

/** `record` as it will read back. Throws where JSON has no text for it. */
const asStored = (record: unknown): unknown => (record === undefined ? undefined : JSON.parse(toJson(record)));

/** Why the writes made for a layer were refused, by the layer. */
type Refused = ReadonlyMap<AmendedLayer, { why: unknown }>;
const NONE_REFUSED: Refused = new Map();
const isTaken = (refused: Refused) => ({ layer }: FileWrite): boolean => !layer || !refused.has(layer);

/** What `writes` change in a file that holds `values`, by key: what they write, and over that what their layers amend. A layer
 *  that can't be amended has its own refused, and changes nothing. */
function changesOf(writes: readonly FileWrite[], values: ReadonlyMap<string, unknown>, prefixes: ReadonlySet<string>): { changes: Map<string, unknown>; refused: Refused } {
  const amended = new Map<AmendedLayer, Map<string, unknown>>();
  const refused = new Map<AmendedLayer, { why: unknown }>();
  for (const layer of new Set(writes.map((write) => write.layer))) {
    if (!layer) continue;
    const written = new Map(writes.filter((write) => write.layer === layer).map(({ key, record }) => [key.slice(layer.prefix.length), record]));
    try {
      const own = [...layer.amend(layerRecordsIn(values, layer.prefix, prefixes), written)].map(([name, record]) => [layer.prefix + name, asStored(record)] as const);
      amended.set(layer, new Map(own));
    } catch (why) {
      refused.set(layer, { why });
    }
  }
  const written = new Map(writes.filter(isTaken(refused)).map((write) => [write.key, write]));
  const boundaries = new Map(values);
  for (const { key, record } of written.values()) {
    if (!isVersionKey(key, prefixes)) continue;
    if (record === undefined) boundaries.delete(key);
    else boundaries.set(key, record);
  }
  const changes = new Map<string, unknown>();
  // Unwritten amendments go first so that $version heads a new file.
  for (const [layer, amendments] of amended) {
    const owns = layerKeysIn(boundaries, layer.prefix, prefixes);
    let warned = false;
    for (const [key, record] of amendments) {
      if (written.has(key)) continue;
      if (owns(key)) changes.set(key, record);
      else if (record !== undefined && !warned) {
        warned = true;
        console.warn(`[prefs] amendment for "${layer.prefix}" cannot write "${key}" outside its layer`);
      }
    }
  }
  for (const { key, record, layer } of written.values()) {
    const amendment = layer && amended.get(layer);
    changes.set(key, amendment?.has(key) ? amendment.get(key) : record);
  }
  return { changes, refused };
}

/** What came of a try to put writes in the file: what tells of the changes found, and why all of them were refused, or
 *  those of some layers, if any were. */
interface Tried {
  tell: () => void;
  refusal?: { why: unknown };
  refused?: Refused;
}

/** Puts `writes` in `file`, whose lock is held. `undefined` where it has to be tried again: it changed meanwhile, the lock was
 *  lost, or the file was there a moment ago and may be put back. */
function rewrite(path: string, file: string, writes: readonly FileWrite[], seen: LastSeen, isGone: boolean, { isHeld }: LockHold, prefixes: ReadonlySet<string>, firstCreated?: string): Tried | undefined {
  sweepLeft(file);
  const read = readFile(file);
  const found = parsed(read);
  if (!found && seen.isThere && !isGone) return undefined;
  // None is made to delete from.
  if (!found && writes.every(({ record }) => record === undefined)) return { tell: seen.now(found) };
  const old = found ?? NEW_TEXT;
  const values = valuesOf(old);
  const { changes, refused } = changesOf(writes, values, prefixes);
  let text: string | undefined;
  try {
    text = withEntries(old, valuesToWrite(values, changes, prefixes));
    if (text !== undefined) refuseReadOnly(file);
  } catch (why) {
    return { tell: seen.now(found), refusal: { why } };
  }
  const isTarget = (): boolean => path === file || linkedFrom(path).at(-1) === file;
  if (text === undefined) return isTarget() ? { tell: seen.now(found), refused } : undefined;
  if (!replaceFile(file, text, () => isHeld() && isTarget() && isUnchanged(read))) return undefined;
  syncDirectory(dirname(file), firstCreated);
  return { tell: seen.now(found, { left: parseFileText(text), written: new Set(writes.filter(isTaken(refused)).map(({ key }) => key)) }), refused };
}

/** Puts `writes` in the file `path` leads to, once no other process is writing it. Answers which layers had theirs refused. */
export async function writeFile(path: string, writes: readonly FileWrite[], seen: LastSeen, prefixes: ReadonlySet<string>): Promise<Refused> {
  const until = Date.now() + LOCK_WAIT_MS;
  let tries = 0;
  const created = new Map<string, string>();
  for (let isGone = false; ;) {
    const file = linkedFrom(path).at(-1)!;
    const lock = `${file}.lock`;
    if (!statSync(file, { throwIfNoEntry: false })) {
      if (seen.isThere && !isGone) {
        isGone = true;
        await pause(SETTLE_MS);
        continue;
      }
      if (writes.every(({ record }) => record === undefined)) {
        seen.now(undefined)();
        return NONE_REFUSED;
      }
      const firstCreated = mkdirSync(dirname(file), { recursive: true });
      if (firstCreated !== undefined) created.set(file, firstCreated);
    }
    const done = locked(lock, (hold) => rewrite(path, file, writes, seen, isGone, hold, prefixes, created.get(file)));
    if (done?.answer) {
      const { tell, refusal, refused } = done.answer;
      // With the lock let go of, as those who hear may do anything; and before the writes count as made, so that a cache
      // knows a change to what it wrote came first.
      tell();
      if (refusal) throw refusal.why;
      return refused ?? NONE_REFUSED;
    }
    if (done && ++tries >= MOST_TRIES) throw new Error(`[prefs] ${file} was not written: it was saved by something else each time it was about to be`);
    if (!done && Date.now() >= until) {
      throw new Error(`[prefs] ${file} was not written: process ${lockHolder(lock) ?? '(unknown)'} holds ${lock}. Delete that if nothing is writing the file`);
    }
    await pause(Math.random() * LOCK_TRY_MS);
  }
}

interface Waiting extends FileWrite {
  resolve: () => void;
  reject: (error: unknown) => void;
}

/** Takes writes in the order they are made, and sends all those made in one tick, or while others are on their way, at once.
 *  Those of a layer that `send` answers was refused fail, and the rest have landed. */
export function createWrites(send: (writes: readonly FileWrite[]) => Promise<Refused>): (key: string, value: unknown, layer?: AmendedLayer) => Promise<void> {
  let waiting: Waiting[] = [];
  let isSending = false;
  const sendAll = async (): Promise<void> => {
    while (waiting.length > 0) {
      const batch = waiting;
      waiting = [];
      try {
        const refused = await send(batch);
        for (const { layer, resolve, reject } of batch) {
          const refusal = layer && refused.get(layer);
          if (refusal) reject(refusal.why);
          else resolve();
        }
      } catch (error) {
        for (const { reject } of batch) reject(error);
      }
    }
    isSending = false;
  };
  return async (key, value, layer) => {
    // As it is now, and one JSON has no text for fails on its own.
    const record = asStored(value);
    await new Promise<void>((resolve, reject) => {
      waiting.push({ key, record, layer, resolve, reject });
      if (isSending) return;
      isSending = true;
      queueMicrotask(() => void sendAll());
    });
  };
}
