import { useCallback, useEffect, useRef } from 'react';
import { createHolds } from '@weasel-js/registry';
import { useKitSettings, useLatest } from '@weasel-js/react';
import { fixedSeat, type FixedSeat, isPrimaryPress } from '@weasel-js/gestures';
import { heldWithin, openPointerSession, pastDragThreshold, type PointerSession, swallowClick, swallowNextClick } from '@weasel-js/routing';

/** Payload carried by an in-flight pointer drag — `kind` routes to drop zones, `ids` lists the dragged items. */
export interface DragPayload {
  kind: string;
  ids: string[];
  data?: unknown;
}

interface DropZone {
  el: HTMLElement;
  accepts: (kind: string) => boolean;
  onDrop: (payload: DragPayload, clientX: number, clientY: number) => void;
  onOver?: (active: boolean) => void;
  onMove?: (payload: DragPayload, clientX: number, clientY: number) => void;
}

interface ActiveDrag {
  ghost: HTMLElement;
  lastZone: DropZone | null;
}

let activeDrag: ActiveDrag | null = null;

const dropZones = createHolds<DropZone>((zone) => () => {
  if (activeDrag?.lastZone !== zone) return;
  activeDrag.lastZone = null;
  zoneCall('onOver', () => zone.onOver?.(false));
});

/** The innermost zone under the point in `doc` that accepts `kind`. */
function findZone(doc: Document, x: number, y: number, kind: string): DropZone | null {
  const ghost = activeDrag?.ghost;
  let el = doc.elementFromPoint(x, y);
  if (el && ghost?.contains(el)) {
    el = doc.elementsFromPoint(x, y).find((hit) => !ghost.contains(hit)) ?? null;
  }
  if (!el) return null;
  let best: DropZone | null = null;
  for (const z of dropZones.keys()) {
    if (!z.el.contains(el) || (best && !best.el.contains(z.el))) continue;
    if (zoneAccepts(z, kind) && dropZones.has(z)) best = z;
  }
  return best && dropZones.has(best) ? best : null;
}

function zoneAccepts(zone: DropZone, kind: string): boolean {
  let ok = false;
  zoneCall('accepts', () => { ok = zone.accepts(kind); });
  return ok;
}

function defaultGhost(source: HTMLElement, payload: DragPayload, seat: FixedSeat): HTMLElement {
  const rect = source.getBoundingClientRect();
  const doc = source.ownerDocument;
  const clone = source.cloneNode(true) as HTMLElement;
  // A named clone would join the page's radio groups and forms: a checked
  // radio's copy unchecks the original as it is appended.
  for (const el of [clone, ...clone.querySelectorAll('[id], [name]')]) {
    el.removeAttribute('id');
    el.removeAttribute('name');
  }
  clone.style.position = 'fixed';
  clone.style.left = '0';
  clone.style.top = '0';
  clone.style.boxSizing = 'border-box';
  clone.style.width = `${rect.width / Math.abs(seat.scale.x)}px`;
  clone.style.height = `${rect.height / Math.abs(seat.scale.y)}px`;
  clone.style.margin = '0';
  clone.style.opacity = '0.85';
  clone.style.zIndex = 'var(--wzl-z-drag, 10000)';
  clone.style.transition = 'none';
  clone.style.transformOrigin = 'center center';
  clone.style.fontFamily = (doc.defaultView ?? window).getComputedStyle(source).fontFamily;
  if (payload.ids.length > 1) {
    const badge = doc.createElement('div');
    badge.textContent = String(payload.ids.length);
    badge.style.position = 'absolute';
    badge.style.top = '-6px';
    badge.style.right = '-6px';
    badge.style.background = '#FFC857';
    badge.style.color = '#000';
    badge.style.borderRadius = '999px';
    badge.style.padding = '2px 8px';
    badge.style.fontWeight = 'bold';
    badge.style.fontSize = '12px';
    badge.style.boxShadow = '0 2px 6px rgba(0,0,0,0.4)';
    clone.appendChild(badge);
  }
  return clone;
}

function positionGhost(el: HTMLElement, seat: FixedSeat, x: number, y: number) {
  const at = seat.toLocal(x, y);
  const left = at.x - el.offsetWidth / 2;
  const top = at.y - el.offsetHeight / 2;
  el.style.transform = `translate(${left}px, ${top}px) scale(0.92)`;
}

/** Call one of a drop zone's callbacks. `activeDrag` is module state that gates every later drag, so a callback
 *  that throws is reported and costs only itself, never the drag's teardown. */
function zoneCall(name: string, fn: () => void): void {
  try {
    fn();
  } catch (err) {
    console.error(`weasel pointerDrag: drop zone ${name} threw`, err);
  }
}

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
  isWanted: () => boolean,
): GhostDrag | null {
  if (activeDrag) return null;
  const doc = source.ownerDocument;
  const seat = fixedSeat(source);
  const ghost = createGhost ? createGhost(source, payload) : defaultGhost(source, payload, seat);
  if (!isWanted() || activeDrag) return null;
  ghost.style.pointerEvents = 'none';
  seat.host.appendChild(ghost);
  if (!isWanted() || activeDrag) {
    ghost.remove();
    return null;
  }
  positionGhost(ghost, seat, startX, startY);
  const drag: ActiveDrag = { ghost, lastZone: null };
  activeDrag = drag;

  const teardown = () => {
    activeDrag = null;
    ghost.remove();
    const { lastZone } = drag;
    drag.lastZone = null;
    zoneCall('onOver', () => lastZone?.onOver?.(false));
  };

  return {
    move(e) {
      if (activeDrag !== drag) return;
      positionGhost(ghost, seat, e.clientX, e.clientY);
      const zone = findZone(doc, e.clientX, e.clientY, payload.kind);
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
      const zone = findZone(doc, e.clientX, e.clientY, payload.kind);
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

/**
 * Lift `guard` once pointer `pointerId` is no longer held: at its release,
 * handing over to {@link swallowNextClick} for the click that release brings,
 * or at once when the pointer is canceled or pressed again.
 */
function afterRelease(target: Element, press: Pick<PointerEvent, 'pointerId' | 'pointerType' | 'buttons'>, guard: () => void): void {
  const doc = target.ownerDocument;
  const types = ['pointerup', 'pointercancel', 'pointerdown', 'pointermove'] as const;
  const on = (e: PointerEvent) => {
    const samePointer = e.pointerId === press.pointerId;
    const newPrimary = e.type === 'pointerdown' && e.isPrimary && e.pointerType === press.pointerType;
    if (!samePointer && !newPrimary) return;
    if (e.type === 'pointermove' && !(press.buttons > 0 && e.buttons === 0)) return;
    for (const type of types) doc.removeEventListener(type, on, true);
    guard();
    if (e.type === 'pointerup') swallowNextClick(target);
  };
  for (const type of types) doc.addEventListener(type, on, true);
}

/** Options for `useDragHandle`; supply `createGhost` to override the default DOM-clone ghost. The ghost is given
 *  `pointer-events: none`. Drop-zone lookup also skips any hit-testable descendants. */
export interface DragHandleOptions {
  createGhost?: (source: HTMLElement, payload: DragPayload) => HTMLElement;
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
  useEffect(() => () => { live.current?.cancel(); }, []);

  const onPointerDown = useCallback((e: React.PointerEvent<HTMLElement>) => {
    if (!isPrimaryPress(e)) return;
    // A second finger would replace `live`, and its release would then clear
    // the ref while the first drag runs on with nothing to cancel it.
    if (live.current) return;
    const target = e.currentTarget as HTMLElement;
    // Not `instanceof Element`: a source in another window's document has that window's Element.
    const pressed = e.target as Partial<Element> | null;
    if (pressed?.closest?.('input, button, select, textarea')) return;
    const start = { clientX: e.clientX, clientY: e.clientY };
    const press = { pointerId: e.pointerId, pointerType: e.pointerType, buttons: e.buttons };
    let ghost: GhostDrag | null = null;
    let past = false;
    let dropClickGuard: (() => void) | null = null;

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
        if (heldWithin(press.pointerId, target, session)) {
          session.cancel();
          return;
        }
        const payload = getPayloadRef.current();
        if (!session.active) return;
        if (!payload) {
          session.cancel();
          return;
        }
        ghost = beginPointerDrag(
          payload, target, ev.clientX, ev.clientY, optsRef.current?.createGhost, () => session.active,
        );
        if (!ghost) return;
        dropClickGuard = swallowClick(target);
        ghost.move(ev);
      },
      onEnd: (ev) => {
        live.current = null;
        ghost?.drop(ev);
        if (dropClickGuard) {
          dropClickGuard();
          swallowNextClick(target);
        }
      },
      onCancel: (reason) => {
        live.current = null;
        ghost?.cancel();
        if (!dropClickGuard) return;
        // Only an abort, an Escape or a blur leaves the button down, with a release still to come.
        if (reason === 'aborted' || reason === 'escape' || reason === 'blur') afterRelease(target, press, dropClickGuard);
        else dropClickGuard();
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
  return useCallback((el: T | null) => {
    cleanupRef.current?.();
    cleanupRef.current = null;
    if (!el) return;
    cleanupRef.current = dropZones.hold({
      el,
      accepts: (k) => optsRef.current.accepts(k),
      onDrop: (p, x, y) => optsRef.current.onDrop(p, x, y),
      onOver: (a) => optsRef.current.onOver?.(a),
      onMove: (p, x, y) => optsRef.current.onMove?.(p, x, y),
    });
  }, [optsRef]);
}
