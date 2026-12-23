import { type TokenScale, usePersistedState } from '@weasel-js/labkit';
import { getOwn } from '@weasel-js/registry';
import type { TokenChange } from '@weasel-js/ui/components/TokenPanel';
import { useMemo } from 'react';
import type { ToFrame } from '../../protocol/messages';
import { type CssOverrides, useCssOverrides } from './overrides';
import { liveScales, scaleValuesFor } from './themeScales';
import { useVarsHistory, type VarsHistory, type VarsState } from './varsHistory';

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
  previewScale(group: string, next: TokenScale): void;
  cancelPreview(): void;
}

/**
 * The trial's variable overrides and scale edits, each change one undoable step, with every override a step puts in
 * force or takes away sent to the trial's frame by `send`.
 */
export function useVarsEdits(send: ((msg: ToFrame) => void) | null): VarsEdits {
  const [overrides, setOverrides] = useCssOverrides();
  const [edited, setEdited] = usePersistedState<Readonly<Record<string, TokenScale>>>('fg-css-vars-scales', {}, { scope: 'trial' });
  const state = useMemo<VarsState>(() => ({ overrides, scales: edited }), [overrides, edited]);
  const opened = useVarsHistory(state, (from, to) => {
    setOverrides(to.overrides);
    setEdited(to.scales);
    for (const name of new Set([...Object.keys(from.overrides), ...Object.keys(to.overrides)])) {
      if (getOwn(from.overrides, name) !== getOwn(to.overrides, name)) send?.({ type: 'vars.set', name, value: getOwn(to.overrides, name) ?? null });
    }
  });
  // A scale edit no step shows any more is dropped with the last of its overrides, by an edit or a save alike.
  const live = (next: VarsState): VarsState => ({ ...next, scales: liveScales(next.scales, next.overrides) });
  const history: VarsHistory = {
    ...opened,
    commit: (next, key) => opened.commit(live(next), key),
    reset: (next, back) => opened.reset(live(next), back === undefined ? undefined : live(back)),
  };
  const written = (changes: readonly TokenChange[]): VarsState => {
    const now = history.current();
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
  const previewScale = (group: string, next: TokenScale) => {
    const state = scaled(group, next);
    if (state) history.preview(state);
  };
  return { overrides, edited, history, write, editScale, previewWrite, previewScale, cancelPreview: history.cancel };
}
