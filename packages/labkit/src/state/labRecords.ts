import { isPlainObject } from '@weasel-js/core';
import { isFiniteNumber } from '@weasel-js/registry';
import type { LabDocument, SavedSnapshot, SerializedTrial } from './types';

const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;
const ESCAPED_SURROGATE = /(%u[0-9A-F]{4})/;

/** `text` URI-encoded, so it holds no `:`. `encodeURIComponent` throws on a lone surrogate, which is
 *  written as `%u` and its four hex digits instead: a form `encodeURIComponent` never writes. */
export function encodeName(text: string): string {
  let out = '';
  let from = 0;
  for (const m of text.matchAll(LONE_SURROGATE)) {
    const code = m[0].charCodeAt(0).toString(16).toUpperCase();
    out += `${encodeURIComponent(text.slice(from, m.index))}%u${code}`;
    from = m.index + 1;
  }
  return out + encodeURIComponent(text.slice(from));
}

/** The text `encodeName` encoded; throws on a malformed escape, as `decodeURIComponent` does. */
export function decodeName(encoded: string): string {
  return encoded
    .split(ESCAPED_SURROGATE)
    .map((part, i) =>
      i % 2 === 1
        ? String.fromCharCode(Number.parseInt(part.slice(2), 16))
        : decodeURIComponent(part),
    )
    .join('');
}

/** Every record of the lab stored under `storageKey` starts with this. The key
 *  is encoded, so it holds no `:` and one lab's prefix can never reach into
 *  another lab's records. */
export function labPrefix(storageKey: string): string {
  return `lk:${encodeName(storageKey)}:`;
}

export const META_RECORD = 'meta';
export const LAYOUT_RECORD = 'layout';
export const UNDOCK_RECORD = 'undock';

export function trialRecord(id: string): string {
  return `trial:${encodeName(id)}`;
}

export function saveRecord(id: string): string {
  return `save:${encodeName(id)}`;
}

/** The prefix every value scoped to one trial shares. */
export function trialValuesPrefix(trialId: string): string {
  return `value:trial:${encodeName(trialId)}:`;
}

/** Where a `usePersistedState` value lives: under its trial, or — with a null
 *  trial — under the lab. */
export function valueRecord(trialId: string | null, name: string): string {
  const encoded = encodeName(name);
  return trialId === null ? `value:lab:${encoded}` : `${trialValuesPrefix(trialId)}${encoded}`;
}

/** What a record name addresses, or null for a name no lab writes. */
export type RecordName =
  { kind: 'meta' | 'layout' | 'undock' | 'value' } | { kind: 'trial' | 'save'; id: string };

export function parseRecordName(name: string): RecordName | null {
  const parts = name.split(':');
  try {
    switch (parts[0]) {
      case 'meta':
      case 'layout':
      case 'undock':
        return parts.length === 1 ? { kind: parts[0] } : null;
      case 'trial':
      case 'save':
        return parts.length === 2 ? { kind: parts[0], id: decodeName(parts[1] ?? '') } : null;
      case 'value':
        return (parts[1] === 'lab' && parts.length === 3) ||
          (parts[1] === 'trial' && parts.length === 4)
          ? { kind: 'value' }
          : null;
      default:
        return null;
    }
  } catch {
    return null;
  }
}

/** The fields of the meta record. */
export interface LabMeta {
  version: number;
  mode: unknown;
}

const isObject = isPlainObject;

/** A document as the records a lab stores it in, each trial at its place in `orders` or else its index, `meta`
 *  last — so a write in
 *  this order that stops partway leaves no `meta`, and the next open folds the
 *  old storage again rather than trusting a partial set. */
export function recordsOfDocument(
  doc: LabDocument,
  orders?: ReadonlyMap<string, number>,
): [string, unknown][] {
  return [
    ...doc.trials.map((t, i): [string, unknown] => [
      trialRecord(t.id),
      { ...t, order: orders?.get(t.id) ?? i },
    ]),
    ...doc.saves.map((s): [string, unknown] => [saveRecord(s.id), s]),
    [LAYOUT_RECORD, doc.layout],
    [UNDOCK_RECORD, doc.undockedPanels],
    [META_RECORD, { version: doc.version, mode: doc.mode } satisfies LabMeta],
  ];
}

/** Records joined back into an unmigrated document, with each trial's stored
 *  order. Null when there is no `meta` record — no lab has been stored here in
 *  this form. */
export function documentOfRecords(
  entries: Iterable<[string, unknown]>,
): { doc: Record<string, unknown>; orders: Map<string, number> } | null {
  let meta: unknown;
  let layout: unknown;
  let undock: unknown;
  const trials: { trial: SerializedTrial; order: number }[] = [];
  const saves: SavedSnapshot[] = [];

  for (const [name, value] of entries) {
    const parsed = parseRecordName(name);
    if (!parsed) continue;
    switch (parsed.kind) {
      case 'meta':
        meta = value;
        break;
      case 'layout':
        layout = value;
        break;
      case 'undock':
        undock = value;
        break;
      case 'trial':
        if (isObject(value)) {
          const { order: _order, ...rest } = value;
          trials.push({
            trial: { ...rest, id: parsed.id } as SerializedTrial,
            order: storedOrder(value) ?? Infinity,
          });
        }
        break;
      case 'save':
        if (isObject(value)) saves.push({ ...value, id: parsed.id } as SavedSnapshot);
        break;
    }
  }
  if (!isObject(meta)) return null;

  const orders = placed(trials);
  saves.sort(compareSnapshotOrder);

  return {
    doc: {
      version: meta.version,
      mode: meta.mode,
      trials: trials.map((t) => t.trial),
      saves,
      layout,
      undockedPanels: undock,
    },
    orders,
  };
}

/** The order a trial's record carries; undefined for a record with none, and for a value that is no record. */
export function storedOrder(record: unknown): number | undefined {
  return isObject(record) && isFiniteNumber(record.order) ? record.order : undefined;
}

/** Sorts `trials` as a lab lists them, and answers each one's place: those stored with no order (`Infinity`) follow
 *  every one that has it, by id. */
function placed(trials: { trial: { id: string }; order: number }[]): Map<string, number> {
  trials.sort(compareTrialOrder);
  const orders = new Map<string, number>();
  let next = 0;
  for (const { trial, order } of trials) {
    const at = Number.isFinite(order) ? order : next;
    orders.set(trial.id, at);
    next = Math.max(next, at + 1);
  }
  return orders;
}

/** Each trial's place among the records in `entries`, as `documentOfRecords` gives it. */
export function trialOrdersIn(entries: Iterable<[string, unknown]>): Map<string, number> {
  const trials: { trial: { id: string }; order: number }[] = [];
  for (const [name, value] of entries) {
    const parsed = parseRecordName(name);
    if (parsed?.kind !== 'trial' || !isObject(value)) continue;
    trials.push({ trial: { id: parsed.id }, order: storedOrder(value) ?? Infinity });
  }
  return placed(trials);
}

/** Stored order first; two trials added at once in two tabs can share an
 *  order, so the id breaks the tie the same way everywhere. */
export function compareTrialOrder(
  a: { trial: { id: string }; order: number },
  b: { trial: { id: string }; order: number },
): number {
  if (a.order !== b.order) return a.order < b.order ? -1 : 1;
  return a.trial.id < b.trial.id ? -1 : a.trial.id > b.trial.id ? 1 : 0;
}

/** Oldest first, wherever a lab lists its snapshots; two saved at once break the tie by id. */
export function compareSnapshotOrder(a: SavedSnapshot, b: SavedSnapshot): number {
  if (a.savedAt !== b.savedAt) return a.savedAt < b.savedAt ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}
