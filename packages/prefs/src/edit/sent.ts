import { getOwn, isPlainObject, setOwn } from '@weasel-js/registry';
import { readLocal, sameStored, writeLocal } from '@weasel-js/storage';
import { carry } from './carry';
import { DATA, FROM, packDraft, unpackDraft, upgradePacked, type DraftStorage } from './draft';
import type { SchemaRoot } from './schemaEdit';
import type { PrefTypes } from './types';

const sentKey = (draftKey: string): string => `${draftKey}:sent`;
const json = (packed: unknown): unknown => JSON.parse(JSON.stringify(packed));

/** `schema`, just submitted, as storage can hold it. */
export function packSent(schema: SchemaRoot, source: SchemaRoot, types?: PrefTypes): unknown {
  return json(packDraft(schema, source, types));
}

/** Keep what was submitted beside the draft under `draftKey`, to tell it later from edits made since. */
export function saveSent(draftKey: string, sent: unknown, storage?: DraftStorage): void {
  // Without storage the editor that sent it still holds it, until a reload.
  writeLocal(sentKey(draftKey), sent, storage);
}

/** What was last submitted beside the draft under `draftKey`; `null` with none. */
export function openSent(draftKey: string, storage?: DraftStorage): unknown {
  return upgradePacked(readLocal(sentKey(draftKey), storage) ?? null);
}

export function dropSent(draftKey: string, storage?: DraftStorage): void {
  writeLocal(sentKey(draftKey), undefined, storage);
}

/** Where code `sent` points into its source now sits in the source that took it: each origin `sent` holds, as text,
 *  beside the one `now` holds at the same place. */
function originsTaken(sent: unknown, now: unknown, out = new Map<string, unknown>()): Map<string, unknown> {
  if (Array.isArray(sent) && Array.isArray(now)) for (const [i, v] of sent.entries()) originsTaken(v, now[i], out);
  if (!isPlainObject(sent) || !isPlainObject(now)) return out;
  if (Object.hasOwn(sent, DATA) || Object.hasOwn(now, DATA)) {
    const left = Object.hasOwn(sent, DATA) ? sent[DATA] : sent;
    const right = Object.hasOwn(now, DATA) ? now[DATA] : now;
    if (isPlainObject(left) && isPlainObject(right)) {
      for (const [key, value] of Object.entries(left)) {
        if (Object.hasOwn(right, key)) originsTaken(value, getOwn(right, key), out);
      }
    }
    return out;
  }
  if (Object.hasOwn(sent, FROM) && Object.hasOwn(now, FROM)) {
    const was = JSON.stringify(sent[FROM]);
    if (!out.has(was)) out.set(was, now[FROM]);
    return out;
  }
  for (const [k, v] of Object.entries(sent)) if (Object.hasOwn(now, k)) originsTaken(v, getOwn(now, k), out);
  return out;
}

/** `packed` with each code origin it holds that `taken` names put where `taken` says it sits now. */
function withOrigins(packed: unknown, taken: ReadonlyMap<string, unknown>): unknown {
  if (Array.isArray(packed)) return packed.map((v) => withOrigins(v, taken));
  if (!isPlainObject(packed)) return packed;
  if (Object.hasOwn(packed, DATA) && isPlainObject(packed[DATA])) {
    return { [DATA]: Object.fromEntries(Object.entries(packed[DATA]).map(([key, value]) => [key, withOrigins(value, taken)])) };
  }
  if (Object.hasOwn(packed, FROM)) {
    const to = taken.get(JSON.stringify(packed[FROM]));
    return to === undefined ? packed : { ...packed, [FROM]: to };
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(packed)) setOwn(out, k, withOrigins(v, taken));
  return out;
}

/**
 * `schema` once what was `sent` is in `source`: the submitted changes are the source's now and no longer the
 * reader's, and edits made since the submission stay. `source` itself when none were. `editedOn` is the source
 * `schema` was edited on, where its code came from, which `sent` was packed against too: code is found by identity,
 * so a leaf moved since keeps the code it had there, taken back from `source` where `source` keeps what `sent` held
 * at that place. Default: `source`. `sent` may be in a shape stored before the current one, such as a schema an asset
 * set submitted, which is read as it would be written now.
 */
export function afterTaken<R extends SchemaRoot>(schema: R, sent: unknown, source: R, types?: PrefTypes, editedOn: SchemaRoot = source): R {
  const now = json(packDraft(source, source, types));
  const was = upgradePacked(sent);
  const taken = originsTaken(was, now);
  const next = carry(withOrigins(json(packDraft(schema, editedOn, types)), taken), withOrigins(was, taken), now);
  return sameStored(next, now) ? source : unpackDraft(next, source, types);
}
