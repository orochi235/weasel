import { fixedSeat } from '@weasel-js/gestures';
import { DragGhost as UiDragGhost } from '@weasel-js/ui/components/DragGhost';
import { useCallback, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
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

/** The padding ui's ghost puts around what it holds, left and right together, in its own px. */
const FRAME = 2;

/** The dragged item's label, just below-right of `screenPos`, and `reason` under it when given, wrapped to the
 *  viewport's width. Near the viewport's right or bottom edge it goes to the pointer's other side, so all of it stays
 *  in view. */
export function DragGhost({ item, screenPos, from, reason }: DragGhostProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const view = useViewportSize(from.ownerDocument);
  // Measured again when what it shows or the width it wraps to changes; the position alone never resizes it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the label, reason, and viewport are what its size answers to
  useLayoutEffect(() => {
    const box = ref.current?.parentElement?.getBoundingClientRect();
    if (box && (box.width !== size.width || box.height !== size.height))
      setSize({ width: box.width, height: box.height });
  }, [item.label, reason, view.width, size.width, size.height]);
  // The ghost draws inside the drag's theme host, which a transform may scale.
  const maxWidth =
    view.width > 0 ? view.width / Math.abs(fixedSeat(from).scale.x) - FRAME : undefined;
  return (
    <UiDragGhost
      at={{
        left: sideFor(screenPos.x, size.width, view.width),
        top: sideFor(screenPos.y, size.height, view.height),
      }}
      from={from}
    >
      <span ref={ref} className="lk-drag-ghost" style={{ maxWidth }}>
        {item.label}
        {reason ? <span className="lk-drag-ghost__reason">{reason}</span> : null}
      </span>
    </UiDragGhost>
  );
}

/** `doc`'s viewport in client px, less its scrollbars, as it resizes. */
function useViewportSize(doc: Document): { width: number; height: number } {
  const subscribe = useCallback(
    (changed: () => void) => {
      doc.defaultView?.addEventListener('resize', changed);
      return () => doc.defaultView?.removeEventListener('resize', changed);
    },
    [doc],
  );
  const { documentElement: root } = doc;
  const width = useSyncExternalStore(subscribe, () => root.clientWidth);
  const height = useSyncExternalStore(subscribe, () => root.clientHeight);
  return { width, height };
}

/** Where along one axis a ghost `extent` long starts: past the pointer at `at`, or before it when it would run past
 *  `limit` there. */
function sideFor(at: number, extent: number, limit: number): number {
  const after = at + OFFSET;
  if (limit <= 0 || after + extent <= limit) return after;
  return Math.max(0, at - OFFSET - extent);
}
