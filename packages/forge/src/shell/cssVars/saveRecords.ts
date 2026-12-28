import { createEmitter, deepEqual } from '@weasel-js/registry';
import type { TrialTheme } from './trialTheme';
import type { VarsState } from './varsState';
import type { AxisChoice } from '@weasel-js/theme';

export type Notice = { readonly outcome: 'saved' | 'error'; readonly text: string };

/** What a save was attempted from: the theme and the axis values it writes into, and the committed edits it writes. */
export interface SaveAttempt {
  readonly theme: string;
  readonly selection: AxisChoice;
  readonly committed: VarsState;
}

/**
 * A trial's last save: whether one is in flight, what it reported, and what the report is about. It is kept with the trial rather than with a panel, so a save landing while another trial is focused is still
 * reported when this one is shown again.
 */
export interface SaveRecord {
  readonly saving: boolean;
  readonly notice: Notice | null;
  /** The attempt; for one that saved, with the committed state it left. */
  readonly about: SaveAttempt;
}

const records = new Map<string, SaveRecord>();
const changed = createEmitter();

export const subscribeSaveRecords = changed.subscribe;

export const saveRecordOf = (key: string): SaveRecord | undefined => records.get(key);

/** Starts a save for `key`, which a closed trial's later answer finds gone. */
export function startSave(key: string, about: SaveAttempt): void {
  records.set(key, { saving: true, notice: null, about });
  changed.emit();
}

/** Reports a save of `key`, unless its trial closed since it started. `about` is what the notice stands for. */
export function reportSave(key: string, notice: Notice, about: SaveAttempt): void {
  if (!records.has(key)) return;
  records.set(key, { saving: false, notice, about });
  changed.emit();
}

/** Whether `shown` is the theme, at the axis values, `about` was attempted from. */
export const isSameTheme = (about: SaveAttempt, shown: Pick<TrialTheme, 'name' | 'selection'>): boolean =>
  about.theme === shown.name && deepEqual(about.selection, shown.selection);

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
