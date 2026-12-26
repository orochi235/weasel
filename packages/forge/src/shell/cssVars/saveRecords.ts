import { createEmitter, deepEqual } from '@weasel-js/registry';
import type { VarsState } from './varsHistory';

export type Notice = { readonly outcome: 'saved' | 'error'; readonly text: string };

/**
 * A trial's last save: whether one is in flight, what it reported, and the theme and committed state it reported it
 * for. It is kept with the trial rather than with a panel, so a save landing while another trial is focused is still
 * reported when this one is shown again.
 */
export interface SaveRecord {
  readonly saving: boolean;
  readonly notice: Notice | null;
  readonly theme: string;
  /** The committed state the notice is about; null while saving. */
  readonly committed: VarsState | null;
}

const records = new Map<string, SaveRecord>();
const changed = createEmitter();

export const subscribeSaveRecords = changed.subscribe;

export const saveRecordOf = (key: string): SaveRecord | undefined => records.get(key);

/** Starts a save for `key`, which a closed trial's later answer finds gone. */
export function startSave(key: string, theme: string): void {
  records.set(key, { saving: true, notice: null, theme, committed: null });
  changed.emit();
}

/** Reports a save of `key`, unless its trial closed since it started. */
export function reportSave(key: string, notice: Notice, committed: VarsState): void {
  const was = records.get(key);
  if (!was) return;
  records.set(key, { ...was, saving: false, notice, committed });
  changed.emit();
}

/** Whether `record`'s notice is about `theme` as it is now committed. */
export const isCurrent = (record: SaveRecord, theme: string, committed: VarsState): boolean =>
  record.theme === theme && record.committed !== null && deepEqual(record.committed, committed);

/** Drops the record of `key`. */
export function dropSave(key: string): void {
  if (records.delete(key)) changed.emit();
}

/** Drops the records of trials not in `open`, as closing a trial does. */
export function keepSavesOf(open: ReadonlySet<string>): void {
  let dropped = false;
  for (const key of records.keys()) {
    if (key.startsWith(TRIAL) && !open.has(key.slice(TRIAL.length))) dropped = records.delete(key) || dropped;
  }
  if (dropped) changed.emit();
}

const TRIAL = 'trial:';

/** The key a trial's record is kept under; a panel outside any trial keys its own. */
export const trialSaveKey = (trialId: string): string => `${TRIAL}${trialId}`;

/** Forgets every record, as reloading the page does. */
export function forgetSaves(): void {
  records.clear();
}
