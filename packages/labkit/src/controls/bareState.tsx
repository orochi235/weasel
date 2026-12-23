import type { PrefLeaf } from '@weasel-js/prefs';
import { ResetControl } from '@weasel-js/ui/components/Properties';
import type { ReactNode } from 'react';
import { controlReadingAt, type RowAutoSource, rowReset } from './rowAuto';

/** What a leaf's control reads its state from, wherever it is drawn. */
export interface BareSource extends Omit<RowAutoSource, 'path' | 'leaf'> {
  enabled: (path: string) => boolean;
}

/** The row state of a control drawn outside a row of its own: a paired cell, or one lifted into a heading. */
export interface BareState {
  /** What the control is handed, and the object an `encoding` reads and writes against. */
  value: unknown;
  siblings: Record<string, unknown> | undefined;
  disabled: boolean;
  /** The leaf's reset, where its setting differs from what a reset makes it: disabled while the leaf is. */
  reset: ReactNode;
}

/** The state of `leaf` at `path` that `ControlRow` would draw, for a control with no row to draw it. */
export function bareStateAt(s: BareSource, path: string, leaf: PrefLeaf): BareState {
  const disabled = !s.enabled(path);
  const onReset = rowReset({ ...s, path, leaf });
  return {
    ...controlReadingAt(s, path, leaf),
    disabled,
    reset: onReset && (
      <ResetControl name={leaf.name || 'this setting'} onReset={onReset} disabled={disabled} />
    ),
  };
}
