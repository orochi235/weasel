import type { ControlDrag } from '@weasel-js/routing';
import { useControlDrags } from '@weasel-js/routing/react';
import { useLatest } from '@weasel-js/react';
import {
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useMemo,
  useRef,
  useState,
} from 'react';
import { type Corner, DEFAULT_INSET, type FloatingPlacement } from 'windease';
import { dragPlacement, floatingItem, ITEM_ID, shownPlacement, STRATEGY } from './dragPlacement';
import { containerInBlock, floatingFrame, useFloatingBoxes } from './floatingBoxes';
import { claimTouchMove, scrollsOnTouch } from './floatingTouch';
import { clientToBlock, containingBlock } from '../../overlays/blockFrame';
import { composedParentOf, isElement, isInControlWithin, isPrimaryPress, pressedElementOf } from '@weasel-js/gestures';

/** What {@link useFloatingPlacement} reads. */
export interface FloatingPlacementOptions {
  /** The floating box itself. */
  panelRef: RefObject<HTMLElement | null>;
  /** The box it floats over. Default: the panel's offset parent, else its parent. One that is not the offset parent is
   *  measured relative to it whenever either box moves or resizes. */
  containerRef?: RefObject<HTMLElement | null>;
  /** Where it rests. Controlled: a drag reports its result through `onPlacementChange` and moves nothing itself. */
  placement: FloatingPlacement;
  /** Called once per drag, on release, with where the drag left it. */
  onPlacementChange: (next: FloatingPlacement) => void;
  /** Corners that may capture it; an empty list, none. Default: all four. */
  snapCorners?: readonly Corner[];
  /** Pixels in from a corner when snapped. Default windease's `DEFAULT_INSET`. */
  inset?: number;
}

/** What {@link useFloatingPlacement} returns. */
export interface FloatingPlacementResult {
  /** Absolute position for the panel element. */
  style: CSSProperties;
  /** The drag surface's pointer-down handler. */
  startDrag: (e: ReactPointerEvent | PointerEvent) => void;
  /** True between the drag crossing its threshold and its release or cancel. */
  dragging: boolean;
  /** False until both boxes are measured; an unmeasured panel has no position yet. */
  placed: boolean;
}

function canDragFrom(target: EventTarget | null, panel: Element, touch: boolean): boolean {
  for (let el = isElement(target) ? target : null; el; el = composedParentOf(el)) {
    if (el.hasAttribute('data-no-drag') || (touch && scrollsOnTouch(el))) return false;
    if (el === panel) return !isInControlWithin(target, panel);
  }
  return false;
}

/** The panel hears no press itself: a drag starts from `startDrag`, wherever its caller puts it. */
const NO_DRAGS: readonly ControlDrag[] = [];

/**
 * Places a box over its container and lets a drag move it, snapping to the container's corners.
 *
 * Drives windease's `floatingStrategy` as a pure function rather than mounting a windease container: one item and
 * no zone tree, so the node model would be all cost. The drag is threshold-gated and captures the pointer only once
 * it is a drag, so a press on a non-native control inside the box still clicks it. The box follows the pointer
 * while dragging; the release reports the result once, and the box stays where it was dropped until `placement`
 * first changes or a press ends without dragging. A press that drags takes the box from where it is shown, a drop the
 * host has yet to answer included, and never jumps it back to `placement`. That hold compares `placement` by identity,
 * so a host passes a stable object, not one built afresh each render. Each move places the box from where it was
 * pressed by the pointer's whole travel, so a corner it passed or an edge it was held against does not offset it from
 * the pointer; travel is mapped through the containing block as measured at the press, so the box stays under the
 * pointer in a transformed container. Only the primary button drags.
 * Escape puts it back. Persists nothing.
 */
export function useFloatingPlacement({
  panelRef,
  containerRef,
  placement,
  onPlacementChange,
  snapCorners,
  inset = DEFAULT_INSET,
}: FloatingPlacementOptions): FloatingPlacementResult {
  const options = useMemo(() => ({ inset }), [inset]);

  const { container, size, origin, boxes, syncContainer } = useFloatingBoxes(panelRef, containerRef);
  // Where a drag has the box, and the placement it started from. After the release it holds until `placement` moves
  // off that one, so a host that commits a tick later never shows the box back where it was.
  const [live, setLive] = useState<{ at: FloatingPlacement; over: FloatingPlacement; dragging: boolean } | null>(null);
  // A placement that moved ends the hold, so the placement coming back to where the drag began does not revive it.
  if (live && !live.dragging && live.over !== placement) setLive(null);
  const shown = live && (live.dragging || live.over === placement) ? live.at : placement;

  const item = useMemo(() => floatingItem(size, snapCorners), [size, snapCorners]);

  const rect = STRATEGY
    .layout({
      items: [item],
      container,
      state: { at: { [ITEM_ID]: shown }, inner: undefined },
      options,
    })
    .placements.get(ITEM_ID);

  // Where the next drag starts: a drop the host has yet to answer, but never a drag still under way, which
  // the press that takes it over cancels.
  const rest = live?.dragging ? placement : shown;

  // A drag outlives the render that started it, so the reducer's inputs are
  // read here and not from that render's closure — a container resized
  // mid-drag would otherwise place the panel against its old box.
  const latest = useLatest({ container, options, item, placement, rest, live, onPlacementChange });
  // The press that has the panel. A later one takes it over, and the one before hears nothing more.
  const holder = useRef<object | null>(null);

  const begin: ControlDrag['begin'] = ({ at: press, element, event }) => {
    const mine = {};
    holder.current = mine;
    const held = (): boolean => holder.current === mine;
    const stopTouch = event.pointerType === 'touch' ? claimTouchMove(element, held) : undefined;
    const el = panelRef.current;
    // The box stays where it is shown until the press drags it or ends; a cancel puts back what was shown here.
    const before = latest.current.live?.dragging ? null : latest.current.live;
    // A drag still under way is cancelled by this press, which starts from `placement` instead.
    if (latest.current.live?.dragging) setLive(null);
    const block = el && containingBlock(el);
    const frame = el && block ? floatingFrame(el, block) : null;
    const startPoint = frame ? clientToBlock(press, frame) : press;
    let last = press;
    // windease keeps an anchored placement's own x/y as the drag's base, which a whole-travel delta then offsets.
    const parent = containerRef?.current
      ?? (block === el?.ownerDocument.documentElement ? el?.parentElement : block)
      ?? boxes?.parent;
    const measured = el && block && frame && parent && parent.clientWidth > 0
      ? containerInBlock({ el, block, parent }, { w: parent.clientWidth, h: parent.clientHeight }, frame)
      : null;
    if (measured) syncContainer(measured);
    const current = latest.current;
    const from = shownPlacement(current.rest, measured ? { ...current, container: measured.size } : current);
    let at: FloatingPlacement | null = null;
    const follow = (to: { x: number; y: number }): void => {
      if (!held() || (to.x === last.x && to.y === last.y)) return;
      last = to;
      const point = frame ? clientToBlock(to, frame) : to;
      const current = latest.current;
      const bounds = measured && current.container === container ? { ...current, container: measured.size } : current;
      at = dragPlacement(from, point.x - startPoint.x, point.y - startPoint.y, bounds);
      setLive({ at, over: latest.current.placement, dragging: true });
    };
    return {
      move: follow,
      end(_, release, why) {
        stopTouch?.();
        if (!held()) return;
        // The release places the drop, though no move reported where it came; a release the document missed ends at
        // a move made after the button came up, which says nothing of where it was let go.
        if (release && why !== 'missed') follow(release.at);
        holder.current = null;
        // A cancelled drag puts back what was shown at the press; a press that never dragged lets go of a held drop.
        if (why === 'escape' || why === 'lost') {
          setLive(before);
          return;
        }
        if (!release || !at) {
          setLive(null);
          return;
        }
        // The hold lasts until `placement` moves off the one current at the release, which a host that answered the
        // previous drop during this drag has already moved to.
        setLive({ at, over: latest.current.placement, dragging: false });
        latest.current.onPlacementChange(at);
      },
      // A panel replaced or removed takes its press with it, though the hook stays mounted.
      live: () => held() && el === panelRef.current,
    };
  };
  const start = useControlDrags(panelRef, NO_DRAGS);

  const startDrag = (e: ReactPointerEvent | PointerEvent): void => {
    const panel = e.currentTarget;
    const press = 'nativeEvent' in e ? e.nativeEvent : e;
    // React bubbles a press in a portal rendered from inside the panel to it, though it landed elsewhere on the page.
    if (!isElement(panel) || !isPrimaryPress(press) || !canDragFrom(pressedElementOf(press), panel, press.pointerType === 'touch')) return;
    // The canvas stack underneath owns pan/zoom on the same pointer events.
    e.stopPropagation();
    start(e, [{ id: 'panel.move', label: 'Move panel', opens: 'travel', begin }]);
  };

  return {
    style: { position: 'absolute', left: `${(rect?.x ?? 0) + origin.x}px`, top: `${(rect?.y ?? 0) + origin.y}px` },
    startDrag,
    dragging: live?.dragging ?? false,
    placed: rect !== undefined,
  };
}
