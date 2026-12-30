import { useInsertionEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import { createControlEdits, type ControlEdits, type EditCallbacks, type HostCallbacks } from '@weasel-js/ui-input';
import { useEditTarget } from './editTarget';

/** Options for {@link useControlEdits}. */
export interface ControlEditsOptions {
  /** The control is disabled or read-only: no edit opens, and the open one is canceled. */
  refuses?: boolean;
  /** What the value belongs to. A new owner ends the old owner's edit, which reports to the old owner's callbacks. */
  owner?: unknown;
}

/**
 * `createControlEdits` for a controlled control: `edits` over its value and callbacks as last rendered, `shown`, the
 * value to draw, and `callbacks`, for a control nested in this one that edits the whole value. An unmount cancels the
 * open edit.
 */
export function useControlEdits<V>(value: V, cb: HostCallbacks<V>, opts: ControlEditsOptions = {}): {
  shown: V;
  edits: ControlEdits<V>;
  callbacks: Required<EditCallbacks<V>>;
} {
  const { refuses = false, owner } = opts;
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const live = useRef({ value, cb, refuses, owner });
  const [made] = useState(() => {
    const edits = createControlEdits<V>({
      value: () => live.current.value,
      callbacks: () => live.current.cb,
      refuses: () => live.current.refuses,
      redraw,
    });
    return { edits, callbacks: edits.nested(edits, () => edits.begin()) };
  });
  const { edits, callbacks } = made;
  // Before any layout effect, so a nested control that ends its edit in one puts it back into this render's value. A
  // new owner waits for the old one's edit to end.
  useInsertionEffect(() => {
    if (Object.is(live.current.owner, owner)) live.current = { value, cb, refuses, owner };
  });
  useLayoutEffect(() => {
    if (!Object.is(live.current.owner, owner)) {
      edits.end();
      live.current = { value, cb, refuses, owner };
    }
    edits.sync();
  });
  useLayoutEffect(() => () => edits.end(), [edits]);
  useEditTarget(edits.commit);
  // Until the new owner's render commits, the open draft is the old one's.
  const ours = Object.is(live.current.owner, owner);
  return { shown: ours ? edits.shown(value) : value, edits, callbacks };
}
