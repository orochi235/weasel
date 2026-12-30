import type { TokenScale } from '@weasel-js/labkit';
import type { TokenChange } from '@weasel-js/ui/components/TokenPanel';
import { useMemo } from 'react';
import type { CssOverrides } from './overrides';
import { scaleValuesFor } from './themeScales';
import type { ShownTheme } from './trialTheme';
import { useVarsHistory, type VarsHistory } from './varsHistory';
import { mergeChanges, type VarsChange } from './varsState';

/** The CSS variable edits of the trial this is rendered inside, and how to make one. */
export interface VarsEdits {
  /** The overrides the trial shows, previews included, as `edited` does. */
  readonly overrides: CssOverrides;
  /** The scale each edited group's overrides were generated from. */
  readonly edited: Readonly<Record<string, TokenScale>>;
  readonly history: VarsHistory;
  /** Override each variable, or with `null` drop its override, as one step. An empty value, from an emptied field, is held unset. */
  write(changes: readonly TokenChange[]): void;
  /** Regenerate a group's scale from `next`, overriding each of its steps. */
  editScale(group: string, next: TokenScale): void;
  /** `write` and `editScale` as previews: in force at once, and one undo step with the next commit, or put back by `cancelPreview`. */
  previewWrite(changes: readonly TokenChange[]): void;
  /** `editScale` as a preview, with `steps`, where given, applied over the steps it regenerates in the same preview: a
   *  drag put back sends its steps' own state this way. */
  previewScale(group: string, next: TokenScale, steps?: readonly TokenChange[]): void;
  cancelPreview(): void;
}

/** Overrides each of `changes`' variables, or drops its override for `null`, the last change to a variable winning. */
const written = (changes: readonly TokenChange[]): VarsChange => ({
  overrides: Object.fromEntries(changes.map(({ name, value }) => [name, value])),
  scales: {},
});

/** Regenerates every step `group`'s scale has in `theme` from `next`; null where the group has no scale. */
function scaled(group: string, next: TokenScale, theme: ShownTheme): VarsChange | null {
  const values = scaleValuesFor(group, next, theme);
  if (!values) return null;
  // Kept with the edit, so a save can tell whether the scale it lands in still has these steps.
  const tokens = values.map(([name]) => name);
  return { overrides: Object.fromEntries(values), scales: { [group]: { ...next, tokens } } };
}

/**
 * The trial's variable overrides and scale edits, each change one undoable step. The trial's views follow the
 * overrides. A scale edit generates the steps the scale has in `theme`, the one the trial shows.
 */
export function useVarsEdits(theme: ShownTheme): VarsEdits {
  const { state, history } = useVarsHistory();
  const { commit, preview, cancel } = history;
  // The same functions from one edit to the next: the panel redraws every row when they change.
  const actions = useMemo<Pick<VarsEdits, 'write' | 'editScale' | 'previewWrite' | 'previewScale' | 'cancelPreview'>>(
    () => ({
      write: (changes) => commit(written(changes), `token:${changes.map((change) => change.name).join(' ')}`),
      editScale: (group, next) => {
        const change = scaled(group, next, theme);
        if (change) commit(change, `scale:${group}`);
      },
      previewWrite: (changes) => preview(written(changes)),
      previewScale: (group, next, steps = []) => {
        const change = scaled(group, next, theme);
        if (change) preview(mergeChanges(change, written(steps)));
      },
      cancelPreview: cancel,
    }),
    [commit, preview, cancel, theme],
  );
  return { overrides: state.overrides, edited: state.scales, history, ...actions };
}
