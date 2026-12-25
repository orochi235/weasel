import { type TokenScale, usePersistedState } from '@weasel-js/labkit';
import type { TokenChange } from '@weasel-js/ui/components/TokenPanel';
import { useMemo } from 'react';
import { type CssOverrides, useCssOverrides } from './overrides';
import { liveScales, scaleValuesFor } from './themeScales';
import { SCALES_VALUE, useVarsHistory, type VarsHistory, type VarsState } from './varsHistory';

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

/** The trial's variable overrides and scale edits, each change one undoable step. The trial's views follow the overrides. */
export function useVarsEdits(): VarsEdits {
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
    commit: (next, key) => opened.commit(live(next), key),
    settle: (before, clean) => opened.settle(before, (state) => live(clean(state))),
  };
  const written = (changes: readonly TokenChange[], now: VarsState = history.current()): VarsState => {
    const changed = new Set(changes.map((change) => change.name));
    const kept = Object.entries(now.overrides).filter(([name]) => !changed.has(name));
    const set = changes.flatMap(({ name, value }) => (value === null ? [] : [[name, value] as const]));
    return { ...now, overrides: Object.fromEntries([...kept, ...set]) };
  };
  const scaled = (group: string, next: TokenScale): VarsState | null => {
    const values = scaleValuesFor(group, next);
    if (!values) return null;
    const now = history.current();
    return { overrides: { ...now.overrides, ...Object.fromEntries(values) }, scales: { ...now.scales, [group]: next } };
  };
  const write = (changes: readonly TokenChange[]) => history.commit(written(changes), `token:${changes.map((change) => change.name).join(' ')}`);
  const editScale = (group: string, next: TokenScale) => {
    const state = scaled(group, next);
    if (state) history.commit(state, `scale:${group}`);
  };
  const previewWrite = (changes: readonly TokenChange[]) => history.preview(written(changes));
  const previewScale = (group: string, next: TokenScale, steps?: readonly TokenChange[]) => {
    const state = scaled(group, next);
    if (state) history.preview(steps ? written(steps, state) : state);
  };
  return { overrides, edited, history, write, editScale, previewWrite, previewScale, cancelPreview: history.cancel };
}
