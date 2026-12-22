import type {
  History,
  SerializedHistory,
  SerializedHistoryEntry,
  SerializedOp,
} from '@weasel-js/core';
import { getOwn, isPlainObject } from '@weasel-js/registry';
import type { TrialSettings } from '../trial/trialEdit';
import {
  TRIAL_EDIT_OP,
  TRIAL_GUIDES_OP,
  TRIAL_LAYERS_OP,
  type TrialEditArgs,
} from '../trial/trialEditOp';
import type { InstrumentSerializers } from './types';

type Serializer = InstrumentSerializers[string];

/** What a trial's record keeps of its undo across a reload. */
export interface SavedTrialUndo {
  /** The trial's own history, with each edit's state put through the
   *  instrument's `serialize`. */
  trial?: SerializedHistory;
  /** The history the instrument handed over with `useTrialHistory`, as its
   *  `serialize` wrote it. */
  own?: unknown;
}

/** `history` as a trial's record saves it: undefined with nothing to undo or redo. */
export function savedTrialHistory(
  history: History,
  serializer: Serializer,
): SerializedHistory | undefined {
  const out = history.serialize();
  if (out.undoStack.length === 0 && out.redoStack.length === 0 && !out.branches) return undefined;
  const serialize = serializer?.serialize;
  return serialize ? withEditStates(out, (state) => serialize(state)) : out;
}

/** A saved trial history as it restores: each edit's state put back through `deserialize`. */
export function restorableTrialHistory(
  saved: SerializedHistory,
  serializer: Serializer,
): SerializedHistory {
  const deserialize = serializer?.deserialize;
  return deserialize ? withEditStates(saved, deserialize) : saved;
}

/** The latest stamp any entry of `saved` holds. */
export function latestStamp(saved: SerializedHistory): number {
  const entries = [
    ...saved.undoStack,
    ...saved.redoStack,
    ...(saved.branches ?? []).flatMap((b) => b.entries),
  ];
  return entries.reduce((max, e) => Math.max(max, e.timestamp ?? 0), Number.NEGATIVE_INFINITY);
}

const SESSION_OPS: ReadonlySet<string | undefined> = new Set([TRIAL_LAYERS_OP, TRIAL_GUIDES_OP]);

const isSessionStep = (e: SerializedHistoryEntry): boolean =>
  e.forwardOps.length > 0 && e.forwardOps.every((o) => SESSION_OPS.has(o.name));

/** `saved` without the entries that step only what the trial does not save, its layers and its guides: a snapshot
 *  written before those ops were `sessionOnly` may hold one, which nothing rebuilds. */
export function withoutSessionSteps<T extends SerializedHistory>(saved: T): T {
  const keep = (entries: SerializedHistoryEntry[]) => entries.filter((e) => !isSessionStep(e));
  return {
    ...saved,
    undoStack: keep(saved.undoStack),
    redoStack: keep(saved.redoStack),
    ...(saved.branches
      ? {
          branches: saved.branches
            .map((b) => ({ ...b, entries: keep(b.entries) }))
            .filter((b) => b.entries.length > 0),
        }
      : {}),
  };
}

function readSettings(value: Record<string, unknown> | undefined): TrialSettings | undefined {
  if (!value || !Object.hasOwn(value, 'config')) return undefined;
  const auto = getOwn(value, 'auto');
  if (auto !== undefined && (!Array.isArray(auto) || auto.some((path) => typeof path !== 'string')))
    return undefined;
  return { config: getOwn(value, 'config'), auto };
}

/** Reads saved edit args, including older snapshots that omitted an undefined state. */
export function readSavedTrialEdit(value: unknown): TrialEditArgs | null {
  if (!isPlainObject(value)) return null;
  const fields = getOwn(value, 'fields');
  const rawBefore = getOwn(value, 'before');
  const rawAfter = getOwn(value, 'after');
  if (!isPlainObject(rawBefore)) return null;
  const afterRecord = isPlainObject(rawAfter) ? rawAfter : undefined;
  const before = readSettings(rawBefore);
  const after = readSettings(afterRecord);
  if (!before || (rawAfter !== undefined && !after)) return null;
  if (fields === 'edit') {
    return {
      fields,
      before: { ...before, state: getOwn(rawBefore, 'state') },
      ...(after ? { after: { ...after, state: getOwn(afterRecord, 'state') } } : {}),
    };
  }
  if (
    fields !== 'settings' ||
    Object.hasOwn(rawBefore, 'state') ||
    (afterRecord && Object.hasOwn(afterRecord, 'state'))
  )
    return null;
  return { fields, before, ...(after ? { after } : {}) };
}

/** `saved`, with `map` run over the state each trial edit holds. */
function withEditStates(
  saved: SerializedHistory,
  map: (state: unknown, config: unknown) => unknown,
): SerializedHistory {
  const side = <T extends TrialEditArgs['before'] | undefined>(value: T): T =>
    value && 'state' in value && value.state !== undefined
      ? { ...value, state: map(value.state, value.config) }
      : value;
  return withTrialEdits(saved, (args) => (args.fields === 'edit' ? withSides(args, side) : args));
}

/** `saved`, with `map` run over the config each trial edit holds, a settings step's or a state edit's. */
export function withEditConfigs(
  saved: SerializedHistory,
  map: (config: unknown) => unknown,
): SerializedHistory {
  const side = <T extends TrialEditArgs['before'] | undefined>(value: T): T =>
    value && 'config' in value ? { ...value, config: map(value.config) } : value;
  return withTrialEdits(saved, (args) => withSides(args, side));
}

function withSides(
  args: TrialEditArgs,
  side: <T extends TrialEditArgs['before'] | undefined>(value: T) => T,
): TrialEditArgs {
  if (args.fields === 'edit') {
    const after = side(args.after);
    return { ...args, before: side(args.before), ...(after ? { after } : {}) };
  }
  const after = side(args.after);
  return { ...args, before: side(args.before), ...(after ? { after } : {}) };
}

/** `saved`, with `map` run over the args of each trial edit in it. */
function withTrialEdits(
  saved: SerializedHistory,
  map: (args: TrialEditArgs) => TrialEditArgs,
): SerializedHistory {
  const op = (o: SerializedOp): SerializedOp => {
    if (o.name !== TRIAL_EDIT_OP) return o;
    const args = readSavedTrialEdit(o.args);
    return args ? { ...o, args: map(args) } : o;
  };
  const entry = (e: SerializedHistoryEntry): SerializedHistoryEntry => ({
    ...e,
    forwardOps: e.forwardOps.map(op),
    baseOps: e.baseOps.map(op),
  });
  return {
    ...saved,
    undoStack: saved.undoStack.map(entry),
    redoStack: saved.redoStack.map(entry),
    ...(saved.branches
      ? { branches: saved.branches.map((b) => ({ ...b, entries: b.entries.map(entry) })) }
      : {}),
  };
}
