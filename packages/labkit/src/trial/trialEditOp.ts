import type { Op } from '@weasel-js/core';
import { cloneTrialState, type TrialStateCodec } from '../state/cloneTrialState';
import type { LabStore } from '../state/store';
import {
  readTrialEdit,
  readTrialSettings,
  type TrialEdit,
  type TrialSettings,
  writeTrialEdit,
} from './trialEdit';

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

function copyEdit(value: TrialEdit, codec: TrialStateCodec | undefined): TrialEdit {
  return {
    ...copySettings(value),
    state: cloneTrialState(codec, value.state, value.config),
  };
}

/**
 * An undo entry over trial `trialId`'s settings, or its settings and state. It
 * holds them as they stood `before`, and catches what to redo to each time it
 * is undone, since a snapshot is taken when an undoable event fires, before
 * the change it announces has necessarily landed. It writes to the store
 * itself rather than through an adapter, because a trial records these onto
 * an instrument's history too, whose adapter is its own.
 */
export function trialEditOp(
  args: TrialEditArgs,
  store: LabStore,
  trialId: string,
  codec?: TrialStateCodec,
): Op {
  const write = (side: 'before' | 'after'): void => {
    if (args.fields === 'edit') {
      const value = side === 'before' ? args.before : args.after;
      if (value) writeTrialEdit(store, trialId, copyEdit(value, codec), true);
    } else {
      const value = side === 'before' ? args.before : args.after;
      if (value) writeTrialEdit(store, trialId, copySettings(value), false);
    }
  };
  const forward: Op = {
    name: TRIAL_EDIT_OP,
    args,
    label: 'state',
    apply: () => write('after'),
    invert: () => {
      const record = store.getState().trials.find((t) => t.id === trialId);
      if (record) {
        if (args.fields === 'edit') args.after = copyEdit(readTrialEdit(record), codec);
        else args.after = copySettings(readTrialSettings(record));
      }
      return { label: 'state', apply: () => write('before'), invert: () => forward };
    },
  };
  return forward;
}

/** A trial edit entry over `record` as it stands now, ready to record. Its state is copied through `codec`,
 *  the instrument's `serialize` and `deserialize`, where it has them. */
export function trialEditOf(
  record: Parameters<typeof readTrialEdit>[0],
  fields: TrialEditArgs['fields'],
  store: LabStore,
  codec?: TrialStateCodec,
): Op {
  const args: TrialEditArgs =
    fields === 'edit'
      ? { fields, before: copyEdit(readTrialEdit(record), codec) }
      : { fields, before: copySettings(readTrialSettings(record)) };
  return trialEditOp(args, store, record.id, codec);
}
