import { startThresholdDrag, type ThresholdDragHandle } from '@weasel-js/routing';
import { useKitSetting, useLatest } from '@weasel-js/react';
import {
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { type Corner, DEFAULT_INSET, type FloatingPlacement } from 'windease';
import { dragPlacement, floatingItem, ITEM_ID, shownPlacement, STRATEGY } from './dragPlacement';
import { scaleOf, useFloatingBoxes } from './floatingBoxes';
import { isInControlWithin, isPrimaryPress, pressedElementOf } from '@weasel-js/gestures';

/** What {@link useFloatingPlacement} reads. */
export interface FloatingPlacementOptions {
  /** The floating box itself. */
  panelRef: RefObject<HTMLElement | null>;
  /** The box it floats over. Default: the panel's offset parent, else its parent. One that is not the offset parent is
   *  measured where it sits in it, again whenever either box resizes. */
  containerRef?: RefObject<HTMLElement | null>;
  /** Where it rests. Controlled: a drag reports its result through `onPlacementChange` and moves nothing itself. */
  placement: FloatingPlacement;
  /** Called once per drag, on release, with where the drag left it. */
  onPlacementChange: (next: FloatingPlacement) => void;
  /** Corners that may capture it. Default: all four. */
  snapCorners?: readonly Corner[];
  /** Pixels in from a corner when snapped. Default windease's `DEFAULT_INSET`. */
  inset?: number;
}

/** What {@link useFloatingPlacement} returns. */
export interface FloatingPlacementResult {
  /** Absolute position for the panel element. */
  style: CSSProperties;
  /** The panel's `onPointerDown`. */
  startDrag: (e: ReactPointerEvent) => void;
  /** True between the drag crossing its threshold and its release or cancel. */
  dragging: boolean;
  /** False until both boxes are measured; an unmeasured panel has no position yet. */
  placed: boolean;
}

/**
 * A pointerdown on a control, or on a child opting out, is the child's, not a drag. Both are read from the press's
 * composed path, which reaches inside an open shadow root where `target` names its host.
 */
function isInteractive(e: ReactPointerEvent, panel: Element): boolean {
  if (isInControlWithin(pressedElementOf(e.nativeEvent), panel)) return true;
  return e.nativeEvent.composedPath().some((node) => node instanceof Element && node.hasAttribute('data-no-drag'));
}

/**
 * Places a box over its container and lets a drag move it, snapping to the container's corners.
 *
 * Drives windease's `floatingStrategy` as a pure function rather than mounting a windease container: one item and
 * no zone tree, so the node model would be all cost. The drag is threshold-gated and captures the pointer only once
 * it is a drag, so a press on a non-native control inside the box still clicks it. The box follows the pointer
 * while dragging; the release reports the result once, and the box stays where it was dropped until `placement`
 * first changes or the next press. That hold compares `placement` by identity, so a host passes a stable object, not one
 * built afresh each render. Each move places the box from where it was pressed by the pointer's whole travel, so a
 * corner it passed or an edge it was held against does not offset it from the pointer; that travel is divided by the
 * container's scale, measured at the press, so the box stays under the pointer in a transformed container. Only the primary button drags.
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
  const dragPx = useKitSetting('gestures.dragPx');

  const { container, size, origin, boxes } = useFloatingBoxes(panelRef, containerRef);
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

  // A drag outlives the render that started it, so the reducer's inputs are
  // read here and not from that render's closure — a container resized
  // mid-drag would otherwise place the panel against its old box.
  const latest = useLatest({ container, options, item, placement, onPlacementChange, dragPx });
  // The press under way, and the panel it landed on.
  const drag = useRef<{ handle: ThresholdDragHandle; el: HTMLElement | null } | null>(null);

  useEffect(() => () => drag.current?.handle.cancel(), []);
  // A panel replaced or removed takes its press with it, though the hook stays mounted.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    if (drag.current && drag.current.el !== panelRef.current) drag.current.handle.cancel();
  });

  const startDrag = (e: ReactPointerEvent): void => {
    const panel = e.currentTarget as Element;
    // React bubbles a press in a portal rendered from inside the panel to it, though it landed elsewhere on the page.
    if (!panel.contains(e.target as Node)) return;
    if (!isPrimaryPress(e) || isInteractive(e, panel)) return;
    // The canvas stack underneath owns pan/zoom on the same pointer events.
    e.stopPropagation();
    drag.current?.handle.cancel();
    setLive(null);
    const press = { x: e.clientX, y: e.clientY };
    // The pointer moves in viewport pixels and the panel in the container's, which a transform can scale apart.
    const scale = boxes ? scaleOf(boxes.parent) : { x: 1, y: 1 };
    let last = press;
    const over = latest.current.placement;
    // windease keeps an anchored placement's own x/y as the drag's base, which a whole-travel delta then offsets.
    const from = shownPlacement(over, latest.current);
    let at = over;
    let moved = false;
    const end = (): void => {
      drag.current = null;
      setLive(null);
    };
    const follow = (ev: PointerEvent): void => {
      if (ev.clientX === last.x && ev.clientY === last.y) return;
      last = { x: ev.clientX, y: ev.clientY };
      at = dragPlacement(from, (ev.clientX - press.x) / scale.x, (ev.clientY - press.y) / scale.y, latest.current);
      moved = true;
      setLive({ at, over, dragging: true });
    };
    const handle = startThresholdDrag(e, {
      threshold: latest.current.dragPx,
      captureAt: 'threshold',
      onStart: () => setLive({ at, over, dragging: true }),
      onMove: follow,
      onEnd: (ev) => {
        drag.current = null;
        // The release places the drop, though no move reported where it came; a release the document missed ends at
        // a move made after the button came up, which says nothing of where it was let go.
        if (ev.type === 'pointerup') follow(ev);
        if (!moved) return setLive(null);
        setLive({ at, over, dragging: false });
        latest.current.onPlacementChange(at);
      },
      onCancel: end,
    });
    drag.current = { handle, el: panelRef.current };
  };

  return {
    style: { position: 'absolute', left: `${(rect?.x ?? 0) + origin.x}px`, top: `${(rect?.y ?? 0) + origin.y}px` },
    startDrag,
    dragging: live?.dragging ?? false,
    placed: rect !== undefined,
  };
}
