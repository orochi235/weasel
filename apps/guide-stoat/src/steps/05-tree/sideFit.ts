import { useCallback, useState } from 'react';
import { CANVAS } from '../03-view/page';

/** How narrow and how wide the sidebar may be dragged, in CSS pixels, and the width of the seam that drags it. */
export const SIDE = { min: 200, max: 480, seam: 4 };

/** How the sidebar fits the body it shares with the fixed-size canvas. */
export interface SideFit {
  /** The widest the sidebar may be: what the canvas and the seam leave, within `SIDE`. */
  max: number;
  /** The body cannot hold the canvas, the seam, and the narrowest sidebar side by side, so the panels go under the
   *  canvas. */
  stacked: boolean;
}

/** How the sidebar fits a body `bodyWidth` wide. A body not measured yet, at 0, leaves it beside the canvas at its
 *  own maximum. */
export function sideFitIn(bodyWidth: number): SideFit {
  if (bodyWidth === 0) return { max: SIDE.max, stacked: false };
  const room = bodyWidth - CANVAS.width - SIDE.seam;
  return { max: Math.min(SIDE.max, Math.max(SIDE.min, room)), stacked: room < SIDE.min };
}

/** The edit callbacks a `ResizeHandle` takes, as `useSeamWidth` answers them. */
export interface SeamEdits {
  onInput(next: number): void;
  onChange(next: number): void;
  onCancel(): void;
}

/** A pane's width as the seam beside it sets it: the width last chosen, shadowed by a drag until it ends, and the
 *  edit callbacks the kit's `ResizeHandle` takes. The handle is shown the width fitted to the frame, and a cancel
 *  hands that back through `onInput`, so only `onChange` writes the choice: a canceled drag in a narrow frame leaves
 *  the width chosen before it, for a wider frame to give back. */
export function useSeamWidth(initial: number): { width: number; edits: SeamEdits } {
  const [chosen, setChosen] = useState(initial);
  const [dragged, setDragged] = useState<number | null>(null);
  const onChange = useCallback((next: number) => {
    setChosen(next);
    setDragged(null);
  }, []);
  const onCancel = useCallback(() => setDragged(null), []);
  return { width: dragged ?? chosen, edits: { onInput: setDragged, onChange, onCancel } };
}
