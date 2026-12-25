/**
 * Dragging a list's cuts: the control drag `list.cut.move` on the list's container. A press on a cut's bar begins it;
 * past the drag threshold the bar follows the pointer gap to gap, held to its range, and the release reports the cuts
 * once, so one drag is one undo step. Escape, or a lost pointer, puts the cut back. A row running a drag of its own (a
 * reorder) takes its press first, as the gesture system settles any nested drag.
 */
import type { ControlDrag } from '@weasel-js/routing';
import { useControlDrags } from '@weasel-js/routing/react';
import { useLatest } from '@weasel-js/react';
import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import { REORDER_SKIP } from '../../useReorderDragList';
import { inlineDirection } from '../../useRovingTabIndex';
import { canDragCut, cutWall, startCutDrag, type CutDrag, type CutDragHost } from '@weasel-js/ui-logic';
import { edgeScrollBoxes } from '../../edgeScrollBoxes';
import { useEdgeAutoScroll, type EdgeAutoScrollRun } from '../../useEdgeAutoScroll';

export type { CutPreview } from '@weasel-js/ui-logic';

/** The attribute naming a cut bar's slot in the list's `cuts`. */
export const CUT_SLOT_ATTR = 'data-cut-slot';

/** The id of the drag action that moves a cut. */
export const CUT_MOVE_ACTION = 'list.cut.move';

export interface CutDraggerProps extends CutDragHost {
  rootRef: RefObject<HTMLElement | null>;
  cancelRef: RefObject<(() => void) | null>;
  /** Set to the drag in progress, which the list syncs after each render. */
  activeRef: RefObject<CutDrag | null>;
}

/** The slot of the cut bar of `surface` that `element` is or is inside, or `null`. */
export function slotOf(surface: Element, element: Element): number | null {
  const bar = element.closest(`[${CUT_SLOT_ATTR}]`);
  // Only a bar of this list's own: a list nested in one of its rows or heads has cuts of its own.
  if (!bar || bar.closest(`[${REORDER_SKIP}]`)?.parentElement !== surface) return null;
  const slot = Number(bar.getAttribute(CUT_SLOT_ATTR));
  return Number.isInteger(slot) ? slot : null;
}

/** Runs the list's cut drag on its container. Renders nothing. */
export function CutDragger(props: CutDraggerProps): null {
  const latest = useLatest(props);
  const ownsPointer = useRef(false);
  const autoScroll = useEdgeAutoScroll(props.rootRef);
  const drags = useMemo((): ControlDrag[] => [{
    id: CUT_MOVE_ACTION,
    label: 'Move cut',
    opens: 'travel',
    begin({ element }) {
      const { rootRef, movable, cuts } = latest.current;
      const surface = rootRef.current;
      const slot = surface && movable ? slotOf(surface, element) : null;
      const cut = slot === null ? undefined : cuts[slot];
      if (!surface || cut === undefined || ownsPointer.current) return null;
      ownsPointer.current = true;
      let drag: CutDrag | null = null;
      let canceled = false;
      let last: { x: number; y: number } | null = null;
      // Scrolls the list's boxes while the cut dwells at an edge; started once the cut moves.
      let scroll: EdgeAutoScrollRun | null = null;
      // A scroll of the list or a box holding it, by the edge or by a wheel, moves the gaps under the pointer.
      const onScroll = ({ target }: Event): void => {
        if (target instanceof Node && (target.contains(surface) || surface.contains(target))) drag?.sync();
      };
      const stopScroll = (): void => {
        scroll?.stop();
        surface.ownerDocument.removeEventListener('scroll', onScroll, true);
      };
      const startScroll = (): EdgeAutoScrollRun => {
        surface.ownerDocument.addEventListener('scroll', onScroll, true);
        const { axis } = latest.current;
        const boxes = edgeScrollBoxes(surface, axis);
        return autoScroll({
          boxes: () => boxes,
          pointer: () => (canceled || !last ? null : last[axis]),
          wall: () => cutWall(latest.current, cut),
          onScroll: () => drag?.sync(),
        });
      };
      const { cancelRef, activeRef } = latest.current;
      cancelRef.current = () => {
        canceled = true;
        stopScroll();
        drag?.end('cancel');
      };
      /** `final` for the release, which starts no scroll. */
      const follow = (at: { x: number; y: number }, final = false): void => {
        if (canceled) return;
        drag ??= activeRef.current = startCutDrag(() => latest.current, cut, inlineDirection(surface));
        drag.follow(at);
        last = at;
        if (final) return;
        scroll ??= startScroll();
        scroll.poke();
      };
      return {
        move: (at) => follow(at),
        end(how, release) {
          stopScroll();
          if (release) follow(release.at, true);
          activeRef.current = null;
          ownsPointer.current = false;
          cancelRef.current = null;
          drag?.end(how);
        },
        live: () => !canceled && canDragCut(latest.current, cut),
      };
    },
  }], [latest, autoScroll]);
  const { activeRef } = props;
  useLayoutEffect(() => () => { activeRef.current = null; }, [activeRef]);
  useControlDrags(props.rootRef, drags);
  return null;
}
