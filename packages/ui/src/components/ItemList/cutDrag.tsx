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
import { canDragCut, startCutDrag, type CutDrag, type CutDragHost } from './cutDragSession';

export type { CutPreview } from './cutDragSession';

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
      const { cancelRef, activeRef } = latest.current;
      cancelRef.current = () => {
        canceled = true;
        drag?.end('cancel');
      };
      const follow = (at: { x: number; y: number }): void => {
        if (canceled) return;
        drag ??= activeRef.current = startCutDrag(() => latest.current, cut, inlineDirection(surface));
        drag.follow(at);
      };
      return {
        move: follow,
        end(how, release) {
          if (release) follow(release.at);
          activeRef.current = null;
          ownsPointer.current = false;
          cancelRef.current = null;
          drag?.end(how);
        },
        live: () => !canceled && canDragCut(latest.current, cut),
      };
    },
  }], [latest]);
  const { activeRef } = props;
  useLayoutEffect(() => () => { activeRef.current = null; }, [activeRef]);
  useControlDrags(props.rootRef, drags);
  return null;
}
