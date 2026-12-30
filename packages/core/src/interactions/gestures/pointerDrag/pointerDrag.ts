import { useCallback, useEffect, useRef } from 'react';
import { createHolds } from '@weasel-js/registry';
import { useKitSettings, useLatest } from '@weasel-js/react';
import { composedParentOf, nearestPortalHost, isElement, isPrimaryPress, pressedElementOf } from '@weasel-js/gestures';
import { heldWithin, openPointerSession, pastDragThreshold, type PointerSession, type PointerSessionCancelReason, swallowNextClick, swallowRelease } from '@weasel-js/routing';
import { defaultGhost, drawnEdges, mountGhost, positionGhost, sizeDefaultGhost, type MountedGhost } from './dragGhost';
import { type DropZone, findZone, holdDropZoneRoots, zoneCall } from './dropZones';

/** Payload carried by an in-flight pointer drag — `kind` routes to drop zones, `ids` lists the dragged items. */
export interface DragPayload {
  kind: string;
  ids: string[];
  data?: unknown;
}

interface ActiveDrag {
  document: Document;
  ghost: HTMLElement;
  lastZone: DropZone | null;
  /** The press driving it. */
  session: PointerSession;
}

let activeDrag: ActiveDrag | null = null;

const dropZones = createHolds<DropZone>((zone) => {
  const releaseRoots = holdDropZoneRoots(zone.el);
  return () => {
    releaseRoots();
    if (activeDrag?.lastZone !== zone) return;
    activeDrag.lastZone = null;
    zoneCall('onOver', () => zone.onOver?.(false));
  };
});

/** The ghost-and-zones half of a drag, driven by whoever owns the pointer. */
interface GhostDrag {
  move: (e: PointerEvent) => void;
  drop: (e: PointerEvent) => void;
  cancel: () => void;
}

function beginPointerDrag(
  payload: DragPayload,
  source: HTMLElement,
  startX: number,
  startY: number,
  createGhost: ((source: HTMLElement, payload: DragPayload) => HTMLElement) | undefined,
  session: PointerSession,
): GhostDrag | null {
  if (activeDrag) return null;
  const doc = source.ownerDocument;
  const host = nearestPortalHost(source) ?? doc.body;
  const edges = createGhost ? null : drawnEdges(source);
  const ghost = createGhost ? createGhost(source, payload) : defaultGhost(source, payload);
  if (!session.active || activeDrag) return null;
  let mounted: MountedGhost | undefined;
  try {
    mounted = mountGhost(ghost, host);
    if (!session.active || activeDrag) {
      mounted.remove();
      return null;
    }
    const seat = mounted.seat();
    if (edges) sizeDefaultGhost(ghost, edges, seat);
    positionGhost(ghost, seat, startX, startY);
  } catch (error) {
    if (mounted) mounted.remove();
    else ghost.remove();
    throw error;
  }
  const frame = mounted;
  const drag: ActiveDrag = { document: doc, ghost, lastZone: null, session };
  activeDrag = drag;

  const teardown = () => {
    activeDrag = null;
    frame.remove();
    const { lastZone } = drag;
    drag.lastZone = null;
    zoneCall('onOver', () => lastZone?.onOver?.(false));
  };

  return {
    move(e) {
      if (activeDrag !== drag) return;
      positionGhost(ghost, frame.seat(), e.clientX, e.clientY);
      const zone = findZone(dropZones, doc, e.clientX, e.clientY, payload.kind);
      if (activeDrag !== drag) return;
      if (zone !== drag.lastZone) {
        const left = drag.lastZone;
        drag.lastZone = null;
        zoneCall('onOver', () => left?.onOver?.(false));
        if (activeDrag !== drag || drag.lastZone || !zone || !dropZones.has(zone)) return;
        drag.lastZone = zone;
        zoneCall('onOver', () => zone.onOver?.(true));
      }
      if (activeDrag === drag && drag.lastZone === zone) {
        zoneCall('onMove', () => zone?.onMove?.(payload, e.clientX, e.clientY));
      }
    },
    drop(e) {
      if (activeDrag !== drag) return;
      const zone = findZone(dropZones, doc, e.clientX, e.clientY, payload.kind);
      if (activeDrag !== drag) return;
      teardown();
      if (zone && dropZones.has(zone)) {
        zoneCall('onDrop', () => zone.onDrop(payload, e.clientX, e.clientY));
      }
    },
    cancel() {
      if (activeDrag === drag) teardown();
    },
  };
}

/** Options for `useDragHandle`. */
export interface DragHandleOptions {
  /** Makes the ghost that follows the pointer, in place of a copy of the source. The hook mounts it and centers it on
   *  the pointer: it sets `position: fixed`, `left: 0`, `top: 0`, `margin: 0`, `pointer-events: none`, `transform`,
   *  `transform-origin: center center`, and `translate: none` on the element's style, and the `inert` and `aria-hidden` attributes. The ghost inherits the nearest portal host's theme and uses the
   *  browser's top layer when available. Its descendants cannot intercept drops. */
  createGhost?: (source: HTMLElement, payload: DragPayload) => HTMLElement;
}

function pressIsOnControl(event: React.PointerEvent<HTMLElement>): boolean {
  const pressed = event.nativeEvent ? pressedElementOf(event.nativeEvent) : event.target;
  for (let el = isElement(pressed) ? pressed : null; el; el = composedParentOf(el)) {
    if (el.matches('input, button, select, textarea')) return true;
    if (el === event.currentTarget) break;
  }
  return event.currentTarget.closest('input, button, select, textarea') !== null;
}

/** Attach a pointer-driven drag handle: `getPayload` is read at threshold-cross time and a ghost follows the pointer. */
export function useDragHandle(
  getPayload: () => DragPayload | null,
  options?: DragHandleOptions,
) {
  const optsRef = useLatest(options);
  const getPayloadRef = useLatest(getPayload);
  const kitSettingsRef = useLatest(useKitSettings());
  // One session spans the whole press, threshold and all, so a release that
  // never arrives — the row unmounts under the pointer — cannot strand the
  // ghost or its listeners. Before, the two phases owned separate listener
  // triples and only the pre-threshold one was torn down on unmount.
  const live = useRef<PointerSession | null>(null);
  // Sources of drags canceled with the pointer still down, whose release is still to come, each with its wait's cancel.
  const waits = useRef(new Map<() => void, Element>());
  useEffect(() => {
    const open = waits.current;
    return () => {
      live.current?.cancel();
      // A row that outlives the hook can still be clicked by its release; one that is gone cannot.
      for (const [cancel, source] of [...open]) if (!source.isConnected) cancel();
    };
  }, []);

  const onPointerDown = useCallback((e: React.PointerEvent<HTMLElement>) => {
    if (!isPrimaryPress(e)) return;
    // A second finger would replace `live`, and its release would then clear
    // the ref while the first drag runs on with nothing to cancel it.
    if (live.current) return;
    const target = e.currentTarget as HTMLElement;
    if (pressIsOnControl(e)) return;
    const start = { clientX: e.clientX, clientY: e.clientY };
    const { pointerId } = e;
    let ghost: GhostDrag | null = null;
    let past = false;

    // The browser's own drag of an image, a link, or selected text would cancel the pointer.
    const stopNativeDrag = (ev: Event) => { ev.preventDefault(); };
    target.addEventListener('dragstart', stopNativeDrag);
    const close = () => {
      live.current = null;
      target.removeEventListener('dragstart', stopNativeDrag);
    };

    // The click may land on an ancestor the source shares with whatever the pointer was let go over.
    const swallowReleased = () => { swallowNextClick(target.ownerDocument.defaultView ?? window, { pointerId }); };
    const swallowCanceled = (reason: PointerSessionCancelReason) => {
      // Let go of among other buttons still held, whose click comes after the move that says so.
      if (reason === 'missedrelease') swallowReleased();
      const held = reason === 'aborted' || reason === 'escape' || reason === 'blur';
      if (!held || !target.isConnected) return;
      const cancel = swallowRelease(target, e, { onDone: () => { waits.current.delete(cancel); } });
      waits.current.set(cancel, target);
    };

    // No pointer capture: zones are resolved with `elementFromPoint`,
    // which capture would not help, and the source row is free to be removed
    // and re-rendered under the drag.
    // A release the document never saw was let go somewhere unknown, so the payload drops nowhere.
    live.current = openPointerSession(target, e, {
      onMove: (ev) => {
        if (ghost) { ghost.move(ev); return; }
        if (past) return;
        if (!pastDragThreshold(start, ev, kitSettingsRef.current.get('gestures.dragPx'))) return;
        past = true;
        const session = live.current;
        if (!session?.active) return;
        if (heldWithin(pointerId, target, session)) {
          session.cancel();
          return;
        }
        try {
          const payload = getPayloadRef.current();
          if (!session.active) return;
          if (payload) ghost = beginPointerDrag(payload, target, ev.clientX, ev.clientY, optsRef.current?.createGhost, session);
        } catch (error) {
          session.cancel();
          throw error;
        }
        if (ghost) ghost.move(ev);
        else session.cancel();
      },
      onEnd: (ev) => {
        close();
        ghost?.drop(ev);
        if (ghost) swallowReleased();
      },
      onCancel: (reason) => {
        close();
        ghost?.cancel();
        if (ghost) swallowCanceled(reason);
        // Escape goes to the press opened last, and backs out of the drag on screen rather than a press under it.
        else if (reason === 'escape' && activeDrag?.document === target.ownerDocument) activeDrag.session.cancel();
      },
    }, { capture: false, missedRelease: 'cancel' });
  }, [getPayloadRef, optsRef, kitSettingsRef]);

  return { onPointerDown, style: { touchAction: 'none' as const } };
}

/** Options for `useDropZone`; `accepts` filters by `payload.kind`. */
export interface DropZoneOptions {
  accepts: (kind: string) => boolean;
  onDrop: (payload: DragPayload, clientX: number, clientY: number) => void;
  onOver?: (active: boolean) => void;
  onMove?: (payload: DragPayload, clientX: number, clientY: number) => void;
}

/** Register an element as a drop zone for `useDragHandle` payloads. Returns a ref-callback. */
export function useDropZone<T extends HTMLElement>(opts: DropZoneOptions): (el: T | null) => void {
  const optsRef = useLatest(opts);
  const cleanupRef = useRef<(() => void) | null>(null);
  const revision = useRef(0);
  return useCallback((el: T | null) => {
    const binding = ++revision.current;
    const release = cleanupRef.current;
    cleanupRef.current = null;
    release?.();
    if (binding !== revision.current || !el) return;
    cleanupRef.current = dropZones.hold({
      el,
      accepts: (k) => optsRef.current.accepts(k),
      onDrop: (p, x, y) => optsRef.current.onDrop(p, x, y),
      onOver: (a) => optsRef.current.onOver?.(a),
      onMove: (p, x, y) => optsRef.current.onMove?.(p, x, y),
    });
  }, [optsRef]);
}
