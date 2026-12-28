import { type TokenScale, usePersistedState } from '@weasel-js/labkit';
import type { TokenChange } from '@weasel-js/ui/components/TokenPanel';
import { useMemo } from 'react';
import { type CssOverrides, useCssOverrides } from './overrides';
import { liveScales, scaleValuesFor } from './themeScales';
import type { ShownTheme } from './trialTheme';
import { SCALES_VALUE, type VarsChange, useVarsHistory, type VarsHistory, type VarsState } from './varsHistory';

/** The CSS variable edits of the trial this is rendered inside, and how to make one. */
export interface VarsEdits {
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
function written(changes: readonly TokenChange[]): VarsChange {
  const last = new Map(changes.map(({ name, value }) => [name, value]));
  const set = [...last].flatMap(([name, value]) => (value === null ? [] : [[name, value] as const]));
  return {
    tokens: [...last.keys()],
    apply: (now) => ({ ...now, overrides: Object.fromEntries([...Object.entries(now.overrides).filter(([name]) => !last.has(name)), ...set]) }),
  };
}

/** Regenerates every step `group`'s scale has in `theme` from `next`; null where the group has no scale. */
function scaled(group: string, next: TokenScale, theme: ShownTheme): VarsChange | null {
  const values = scaleValuesFor(group, next, theme);
  if (!values) return null;
  // Kept with the edit, so a save can tell whether the scale it lands in still has these steps.
  const tokens = values.map(([name]) => name);
  return {
    tokens,
    apply: (now) => ({ overrides: { ...now.overrides, ...Object.fromEntries(values) }, scales: { ...now.scales, [group]: { ...next, tokens } } }),
  };
}

/**
 * The trial's variable overrides and scale edits, each change one undoable step. The trial's views follow the
 * overrides. A scale edit generates the steps the scale has in `theme`, the one the trial shows.
 */
export function useVarsEdits(theme: ShownTheme): VarsEdits {
  const [overrides, setOverrides] = useCssOverrides();
  const [edited, setEdited] = usePersistedState<Readonly<Record<string, TokenScale>>>(SCALES_VALUE, {}, { scope: 'trial' });
  const state = useMemo<VarsState>(() => ({ overrides, scales: edited }), [overrides, edited]);
  const opened = useVarsHistory(state, (to) => {
    setOverrides(to.overrides);
    setEdited(to.scales);
  });
  // A scale edit no step shows any more is dropped with the last of its overrides, by an edit or a save alike.
  const live = (next: VarsState): VarsState => ({ ...next, scales: liveScales(next.scales, next.overrides) });
  const history: VarsHistory = {
    ...opened,
    commit: (change, key) => opened.commit({ tokens: change.tokens, apply: (state) => live(change.apply(state)) }, key),
    settle: (before, clean) => opened.settle(before, (state) => live(clean(state))),
  };
  const write = (changes: readonly TokenChange[]) => history.commit(written(changes), `token:${changes.map((change) => change.name).join(' ')}`);
  const editScale = (group: string, next: TokenScale) => {
    const change = scaled(group, next, theme);
    if (change) history.commit(change, `scale:${group}`);
  };
  const previewWrite = (changes: readonly TokenChange[]) => history.preview(written(changes));
  const previewScale = (group: string, next: TokenScale, steps?: readonly TokenChange[]) => {
    const change = scaled(group, next, theme);
    if (!change) return;
    if (!steps) return history.preview(change);
    const over = written(steps);
    history.preview({ tokens: [...change.tokens, ...over.tokens], apply: (state) => over.apply(change.apply(state)) });
  };
  return { overrides, edited, history, write, editScale, previewWrite, previewScale, cancelPreview: history.cancel };
}
