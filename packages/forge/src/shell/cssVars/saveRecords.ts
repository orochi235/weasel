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

export function createSaveRecords() {
  const records = new Map<string, SaveRecord>();
  const changed = createEmitter();
  const shown = new Map<string, readonly { readonly theme: TrialTheme }[]>();
  return {
    subscribe: changed.subscribe,
    read: (key: string) => records.get(key),
    start(key: string, about: SaveAttempt) {
      records.set(key, { saving: true, notice: null, about });
      changed.emit();
    },
    report(key: string, notice: Notice, about: SaveAttempt) {
      if (!records.has(key)) return;
      records.set(key, { saving: false, notice, about });
      changed.emit();
    },
    drop(key: string) {
      if (records.delete(key)) changed.emit();
    },
    keepTrials(open: ReadonlySet<string>) {
      let dropped = false;
      for (const key of records.keys()) {
        if (key.startsWith(TRIAL) && !open.has(key.slice(TRIAL.length))) dropped = records.delete(key) || dropped;
      }
      if (dropped) changed.emit();
    },
    shownTheme: (key: string) => shown.get(key)?.at(-1)?.theme,
    noteTheme(key: string, theme: TrialTheme) {
      const noted = { theme };
      shown.set(key, [...(shown.get(key) ?? []), noted]);
      return () => {
        const rest = (shown.get(key) ?? []).filter((other) => other !== noted);
        if (rest.length > 0) shown.set(key, rest);
        else shown.delete(key);
      };
    },
  };
}

/** Whether `shown` is the theme, at the axis values, `about` was attempted from. */
export const isSameTheme = (about: SaveAttempt, shown: Pick<TrialTheme, 'name' | 'selection'>): boolean =>
  about.theme === shown.name && deepEqual(about.selection, shown.selection);

const TRIAL = 'trial:';

/** The key a trial's record is kept under; a panel outside any trial keys its own. */
export const trialSaveKey = (trialId: string): string => `${TRIAL}${trialId}`;
