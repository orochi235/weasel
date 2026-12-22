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

function isSettings(value: unknown): value is TrialSettings {
  if (!isPlainObject(value) || !Object.hasOwn(value, 'config')) return false;
  const auto = getOwn(value, 'auto');
  return auto === undefined || (Array.isArray(auto) && auto.every((p) => typeof p === 'string'));
}

/**
 * `value` as a saved edit's args, or null where its snapshots are not what its `fields` restore. An `'edit'` side with
 * no `state` is one whose state was undefined, which saving drops. It answers `value` itself, never a copy: a scene
 * rebuilds the op apart for undo and for redo, and redo reads the `after` that undo wrote into these args.
 */
export function readSavedTrialEdit(value: unknown): TrialEditArgs | null {
  if (!isPlainObject(value)) return null;
  const fields = getOwn(value, 'fields');
  const before = getOwn(value, 'before');
  const after = getOwn(value, 'after');
  if (!isSettings(before) || (after !== undefined && !isSettings(after))) return null;
  const holdsState = 'state' in before || (after !== undefined && 'state' in after);
  if (fields !== 'edit' && (fields !== 'settings' || holdsState)) return null;
  return value as unknown as TrialEditArgs;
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
    if (!args) return o;
    const mapped = map(args);
    return mapped === args ? o : { ...o, args: mapped };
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
