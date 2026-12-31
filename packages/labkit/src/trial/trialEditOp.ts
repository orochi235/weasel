import type { Op } from '@weasel-js/history';
import { ownAt } from '../config/path';
import { hydratedSettings } from '../state/hydrateSettings';
import { type StateCodec, staleTrialsOf } from '../state/staleTrials';
import type { LabStore } from '../state/store';
import type { InstrumentHooks, TrialRecord } from '../state/types';
import { readTrialSettings, type TrialEdit, type TrialSettings, writeTrialEdit } from './trialEdit';

/** The name a trial's own undo entries go by in a saved history. */
export const TRIAL_EDIT_OP = 'labkit:trialEdit';

/** The name a trial's layer-list steps go by. They are `sessionOnly`: the trial does not save the layer order and
 *  visibility they step. */
export const TRIAL_LAYERS_OP = 'labkit:trialLayers';

/** The name a trial's guide steps go by, `sessionOnly` too. */
export const TRIAL_GUIDES_OP = 'labkit:trialGuides';

/** A trial edit entry's args: plain data, so the entry survives a reload. */
export type TrialEditArgs =
  | { fields: 'settings'; before: TrialSettings; after?: TrialSettings }
  | { fields: 'edit'; before: TrialEdit; after?: TrialEdit };

function copySettings(value: TrialSettings): TrialSettings {
  return structuredClone({ config: value.config, auto: value.auto });
}

interface Capture {
  hooks: InstrumentHooks;
  codec: StateCodec;
  /** Used by a serialize-only codec for live undo. The args still carry its wire value. */
  runtimeState?: { value: unknown };
}

const captures = new WeakMap<TrialSettings, Capture>();

function codecOf(store: LabStore, record: TrialRecord, hooks: InstrumentHooks): StateCodec {
  const stale = staleTrialsOf(store);
  return stale.has(record.id)
    ? stale.get(record.id)
    : ownAt(hooks.serializers, record.instrumentName);
}

function captureEdit(record: TrialRecord, fields: 'edit', store: LabStore): TrialEdit;
function captureEdit(record: TrialRecord, fields: 'settings', store: LabStore): TrialSettings;
function captureEdit(
  record: TrialRecord,
  fields: TrialEditArgs['fields'],
  store: LabStore,
): TrialSettings {
  const hooks = store.getState().instrumentHooks();
  const codec = codecOf(store, record, hooks);
  const settings = copySettings(readTrialSettings(record));
  const capture: Capture = { hooks, codec };
  if (fields === 'settings') {
    captures.set(settings, capture);
    return settings;
  }
  const { state } = record;
  if (codec?.serialize && !codec.deserialize)
    capture.runtimeState = { value: structuredClone(state) };
  const edit = {
    ...settings,
    state: structuredClone(
      state !== undefined && codec?.serialize ? codec.serialize(state) : state,
    ),
  };
  captures.set(edit, capture);
  return edit;
}

function settingsFor(
  store: LabStore,
  record: TrialRecord,
  hooks: InstrumentHooks,
  value: TrialSettings,
): TrialSettings {
  const copied = copySettings(value);
  if (captures.get(value)?.hooks === hooks || staleTrialsOf(store).has(record.id)) return copied;
  const { config, auto } = hydratedSettings(hooks, record.instrumentName, copied);
  return { config, auto };
}

function stateFor(value: TrialEdit, codec: StateCodec, config: unknown): unknown {
  const captured = captures.get(value);
  if (captured?.runtimeState && captured.codec === codec)
    return structuredClone(captured.runtimeState.value);
  const state = structuredClone(value.state);
  if (state === undefined || !codec?.deserialize) return state;
  // A deserialize-only codec never encoded this runtime value.
  if (captured && captured.codec === codec && !codec.serialize) return state;
  return codec.deserialize(state, config);
}

/** Rebuild a saved entry, rejecting unreadable states before the history is installed. */
export function trialEditOp(args: TrialEditArgs, store: LabStore, trialId: string): Op {
  if (args.fields === 'edit') {
    const state = store.getState();
    const record = state.trials.find((t) => t.id === trialId);
    if (record) {
      const hooks = state.instrumentHooks();
      const codec = codecOf(store, record, hooks);
      if (codec?.deserialize) {
        for (const side of [args.before, args.after]) {
          if (side?.state !== undefined)
            stateFor(side, codec, settingsFor(store, record, hooks, side).config);
        }
      }
    }
  }
  return buildTrialEditOp(args, store, trialId);
}

/**
 * An undo entry over trial `trialId`'s settings, or its settings and state. It
 * holds them as they stood `before`, and catches what to redo to each time it
 * is undone, since a snapshot is taken when an undoable event fires, before
 * the change it announces has necessarily landed. It writes to the store
 * itself rather than through an adapter, because a trial records these onto
 * an instrument's history too, whose adapter is its own.
 */
function buildTrialEditOp(args: TrialEditArgs, store: LabStore, trialId: string): Op {
  const current = (): TrialRecord | undefined =>
    store.getState().trials.find((t) => t.id === trialId);
  const write = (side: 'before' | 'after'): void => {
    const record = current();
    if (!record) return;
    const hooks = store.getState().instrumentHooks();
    if (args.fields === 'edit') {
      const value = side === 'before' ? args.before : args.after;
      if (!value) return;
      const settings = settingsFor(store, record, hooks, value);
      const state = stateFor(value, codecOf(store, record, hooks), settings.config);
      writeTrialEdit(store, trialId, { ...settings, state }, true);
    } else {
      const value = side === 'before' ? args.before : args.after;
      if (value) writeTrialEdit(store, trialId, settingsFor(store, record, hooks, value), false);
    }
  };
  const forward: Op = {
    name: TRIAL_EDIT_OP,
    args,
    label: 'state',
    apply: () => write('after'),
    invert: () => {
      const record = current();
      if (record) {
        if (args.fields === 'edit') args.after = captureEdit(record, 'edit', store);
        else args.after = captureEdit(record, 'settings', store);
      }
      return { label: 'state', apply: () => write('before'), invert: () => forward };
    },
  };
  return forward;
}

/** A trial edit entry over `record` as it stands now, ready to record. Its state is held in the
 *  instrument's wire format so the definition in force at undo can read it. */
export function trialEditOf(
  record: TrialRecord,
  fields: TrialEditArgs['fields'],
  store: LabStore,
): Op {
  const args: TrialEditArgs =
    fields === 'edit'
      ? { fields, before: captureEdit(record, fields, store) }
      : { fields, before: captureEdit(record, fields, store) };
  return buildTrialEditOp(args, store, record.id);
}
