import type { HTMLAttributes } from 'react';
import type { NodeId } from 'windease';
import { useDragHandle } from 'windease/react';
import { useTrialDrag } from '../trial/TrialDragContext';

/** Props for `<TileGrip>`: those of the `div` it renders. */
export type TileGripProps = HTMLAttributes<HTMLDivElement>;

// `useDragHandle` needs a node id and windease's DragProvider, so the draggable
// form is a separate component rather than a conditional hook.
function Draggable({
  nodeId,
  reorderable,
  onPointerDown,
  ...rest
}: TileGripProps & { nodeId: NodeId; reorderable: boolean }) {
  const { onPointerDown: press, ...grip } = useDragHandle(nodeId, { enabled: reorderable });
  // The same element either way, so turning reordering on cannot remount what the grip holds.
  return (
    <div
      // Carries the attribute windease knows its grip by: it ignores a press on an element without one.
      {...grip}
      {...rest}
      data-lk-tile-grip={reorderable ? '' : undefined}
      onPointerDown={(event) => {
        onPointerDown?.(event);
        // React bubbles a press up out of a portal: a title bar's popover is outside the bar on the page.
        if (!event.currentTarget.contains(event.target as Node)) return;
        if (!event.defaultPrevented) press(event);
      }}
    />
  );
}

/**
 * The part of a `<Workspace reorderable>` tile a drag starts from: a `div`
 * that picks its tile up when dragged, and reports the drop through the
 * workspace's `onReorder`. Put it around a tile's own header, or anything else
 * that reads as the tile's handle; a `<Trial>`'s title bar is one already. A
 * press on a control inside still reaches the control, and an `onPointerDown`
 * that calls `preventDefault()` keeps that press from starting a drag. A press
 * in a portal rendered inside it, such as a popover, never starts one.
 *
 * Outside a reorderable workspace it is a plain `div`, so a tile need not know
 * whether it can be moved. While it can, the element carries
 * `data-lk-tile-grip`.
 */
export function TileGrip(props: TileGripProps) {
  const drag = useTrialDrag();
  if (drag) return <Draggable nodeId={drag.nodeId} reorderable={drag.reorderable} {...props} />;
  return <div {...props} />;
}
