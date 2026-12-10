import { DragGhost as UiDragGhost } from '@weasel-js/ui/components/DragGhost';
import { useLayoutEffect, useRef, useState } from 'react';
import type { PaletteItem, Point } from '../instrument/types';

/** Props for `DragGhost`. `screenPos` is in client pixels. */
export interface DragGhostProps {
  item: PaletteItem;
  screenPos: Point;
  /** The element the drag began on; the ghost takes its theme and font. */
  from: Element;
  /** Why a drop here would be refused, shown under the label. */
  reason?: string;
}

/** How far the ghost sits from the pointer, in client px. */
const OFFSET = 12;

/** The dragged item's label, just below-right of `screenPos`, and `reason` under it when given. Near the viewport's
 *  right or bottom edge it goes to the pointer's other side, so all of it stays in view. */
export function DragGhost({ item, screenPos, from, reason }: DragGhostProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  // Measured again when what it shows changes; the position alone never resizes it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the label and reason are what its size answers to
  useLayoutEffect(() => {
    const box = ref.current?.parentElement?.getBoundingClientRect();
    if (box && (box.width !== size.width || box.height !== size.height))
      setSize({ width: box.width, height: box.height });
  }, [item.label, reason, size.width, size.height]);
  const view = from.ownerDocument.documentElement;
  return (
    <UiDragGhost
      at={{
        left: sideFor(screenPos.x, size.width, view.clientWidth),
        top: sideFor(screenPos.y, size.height, view.clientHeight),
      }}
      from={from}
    >
      <span ref={ref} className="lk-drag-ghost">
        {item.label}
        {reason ? <span className="lk-drag-ghost__reason">{reason}</span> : null}
      </span>
    </UiDragGhost>
  );
}

/** Where along one axis a ghost `extent` long starts: past the pointer at `at`, or before it when it would run past
 *  `limit` there. */
function sideFor(at: number, extent: number, limit: number): number {
  const after = at + OFFSET;
  if (limit <= 0 || after + extent <= limit) return after;
  return Math.max(0, at - OFFSET - extent);
}
