import { createHolds } from '@weasel-js/registry';
import { createContext, useCallback, useRef, useState } from 'react';
import type { CurveLayer, LayerCtx } from './layerTypes';
import type { ControlEdits, Edit } from '@weasel-js/ui-input';

/** One layer a child of the editor registered: the layer, the state its consumer holds, and the edits of that state. */
export interface LayerEntry {
  layer: CurveLayer<unknown>;
  state: unknown;
  edits: ControlEdits<unknown>;
  /** The edit {@link openLayer} opened, and what to run as it commits, while that edit is open. */
  opened?: { edit: Edit<unknown>; onCommit?: () => void };
  /** The group the layer draws into, whose place in the plot is its place in the stack. */
  el: SVGGElement | null;
}

/** Forgets `entry`'s opened edit once it has closed, so what its `onCommit` holds is not kept past it. */
export function releaseOpened(entry: LayerEntry): void {
  if (entry.opened && !entry.opened.edit.open) entry.opened = undefined;
}

/** Opens an edit of a layer's state, or null while one is open. `onCommit` runs as it commits, ahead of the layer's
 *  `onChange`. The entry holds the edit only while it is open, however it ends. */
export function openLayer(entry: LayerEntry, onCommit?: () => void): Edit<unknown> | null {
  const edit = entry.edits.begin();
  if (!edit) return null;
  entry.opened = { edit, onCommit };
  const closing = (end: () => void): void => {
    try {
      end();
    } finally {
      releaseOpened(entry);
    }
  };
  return {
    get from() { return edit.from; },
    get open() { return edit.open; },
    rebase: (next) => edit.rebase(next),
    now: () => edit.now(),
    input: (next) => edit.input(next),
    draft: (next) => edit.draft(next),
    commit: (...end) => closing(() => edit.commit(...end)),
    cancel: (...to) => closing(() => edit.cancel(...to)),
  };
}

/** What the editor hands each layer child: where to register, and what its render sees. */
export interface LayerHost {
  register(entry: LayerEntry): () => void;
  base: Omit<LayerCtx, 'modifiers'>;
  /** The layer whose gesture is in flight. */
  active: LayerEntry | null;
  /** A render commit holding a layer has begun, ahead of every {@link arrived} in it. */
  committing(): void;
  /** A layer has written the state it rendered with to its entry, over `prev`. */
  arrived(entry: LayerEntry, prev: unknown): void;
}

export const LayerHostContext = createContext<LayerHost | null>(null);

function stackOrder(a: LayerEntry, b: LayerEntry): number {
  if (!a.el || !b.el) return 0;
  return a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
}

/**
 * The editor's side of layer registration. `layers()` lists what is registered bottom to top, the order the layers
 * draw in, which is the order their groups sit in the plot. Whatever the editor puts in `onLeaveRef` hears each layer as it
 * unregisters.
 */
export function useLayerRegistry() {
  const onLeaveRef = useRef<((entry: LayerEntry) => void) | null>(null);
  const [entries] = useState(() => createHolds<LayerEntry>((entry) => () => onLeaveRef.current?.(entry)));
  const layers = useCallback((): LayerEntry[] => [...entries.keys()].sort(stackOrder), [entries]);
  return { register: entries.hold, layers, onLeaveRef };
}
