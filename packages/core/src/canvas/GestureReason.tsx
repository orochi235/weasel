/// <reference path="../css-modules.d.ts" />
/**
 * The reason an in-flight gesture cannot land where it is, beside the pointer:
 * the DOM half of the `reason` overlay, which the canvas layers cannot paint
 * as text.
 */
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { canvasToClient, overlaysOf, type Dispatcher } from '@weasel-js/routing';
import { viewToTransform, type View } from 'core/viewport/view';
import { worldToScreen } from 'core/viewport/viewTransform';
import { resolveOverlays } from 'interactions/actions/resolveOverlays';
import type { CanvasExtensionApi } from './canvasExtension';
import { useOptionalViewRegistry } from './viewRegistry';
import s from './GestureReason.module.css';

const NO_SUBSCRIBE = () => () => {};
const NO_VERSION = () => 0;

/** How far below and right of the pointer the reason sits, in CSS pixels. */
const OFFSET = 14;
/** How far apart the two placements that measure the tag's frame are, in its own pixels. */
const PROBE = 1000;

export interface GestureReasonProps {
  dispatcher: Dispatcher | null | undefined;
  canvasRef: RefObject<HTMLElement | null>;
  viewRef: RefObject<View>;
  /** The canvas whose paints re-place the tag, so it follows a camera that moves with no gesture
   *  publishing: the surface's or a `<CanvasView>`'s. */
  canvasApi?: Pick<CanvasExtensionApi, 'subscribeFrame'> | null;
  /** Place every reason beside the pointer's own client point rather than through a camera: for a
   *  canvas that converts client points through a `clientToWorld` of its own, which has no inverse. */
  atPointer?: boolean;
}

/** The pointer's client point, and what to say there. */
interface Shown { x: number; y: number; text: string }

/** Where one dispatcher's gestures are shown: a world point as a client point, or null where it cannot be placed. */
interface Source { dispatcher: Dispatcher; toClient: (canvas: HTMLElement, x: number, y: number) => readonly [number, number] | null }

/** `toCanvas`, a world point in the canvas's CSS px, carried on to client coords. */
const throughCanvas = (toCanvas: (x: number, y: number) => { x: number; y: number }): Source['toClient'] =>
  (canvas, x, y) => {
    const at = toCanvas(x, y);
    return canvasToClient(canvas, at.x, at.y);
  };

/** The first `reason` overlay of the in-flight gestures, shown beside the pointer: the surface's, then each
 *  `<CanvasView>`'s, each placed through the camera of the view it runs in. */
export function GestureReason({ dispatcher, canvasRef, viewRef, canvasApi, atPointer = false }: GestureReasonProps) {
  const [shown, setShown] = useState<Shown | null>(null);
  const pointerRef = useRef<readonly [number, number] | null>(null);
  useEffect(() => {
    if (!atPointer) return;
    // Capture, so the point is current before the canvas's own handler starts or moves the gesture.
    const onPointer = (e: PointerEvent) => { pointerRef.current = [e.clientX, e.clientY]; };
    document.addEventListener('pointerdown', onPointer, true);
    document.addEventListener('pointermove', onPointer, true);
    return () => {
      document.removeEventListener('pointerdown', onPointer, true);
      document.removeEventListener('pointermove', onPointer, true);
    };
  }, [atPointer]);
  const registry = useOptionalViewRegistry();
  const views = useSyncExternalStore(registry?.subscribe ?? NO_SUBSCRIBE, registry?.getVersion ?? NO_VERSION);
  useEffect(() => {
    const sources: Source[] = [];
    // A view's map to the canvas goes through the surface's clientToWorld too, so it has no inverse either.
    const toClient = (toCanvas: (x: number, y: number) => { x: number; y: number }): Source['toClient'] =>
      atPointer ? () => pointerRef.current : throughCanvas(toCanvas);
    if (dispatcher) {
      sources.push({ dispatcher, toClient: toClient((x, y) => {
        const [sx, sy] = worldToScreen(x, y, viewToTransform(viewRef.current));
        return { x: sx, y: sy };
      }) });
    }
    for (const r of registry?.list() ?? []) sources.push({ dispatcher: r.target.dispatcher, toClient: toClient(r.worldToCanvas) });
    if (sources.length === 0) return;
    const read = () => {
      const canvas = canvasRef.current;
      if (!canvas || !viewRef.current) {
        setShown(null);
        return;
      }
      for (const source of sources) {
        const all = [...source.dispatcher.inFlight().values()].flatMap((h) => [...overlaysOf(h)]);
        const reason = resolveOverlays(all).find((o) => o.kind === 'reason');
        if (reason?.kind !== 'reason') continue;
        const at = source.toClient(canvas, reason.at.x, reason.at.y);
        if (at === null) continue;
        const [x, y] = at;
        setShown((was) => (was?.x === x && was.y === y && was.text === reason.text ? was : { x, y, text: reason.text }));
        return;
      }
      setShown(null);
    };
    read();
    const offs = sources.map((source) => source.dispatcher.subscribe(read));
    if (canvasApi) offs.push(canvasApi.subscribeFrame(read));
    return () => {
      for (const off of offs) off();
      setShown(null);
    };
  }, [dispatcher, canvasRef, viewRef, registry, views, canvasApi, atPointer]);
  const tagRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (tagRef.current && shown) placeFixedAt(tagRef.current, shown.x, shown.y);
  }, [shown]);
  if (shown === null) return null;
  return <div ref={tagRef} role="status" className={s.reason}>{shown.text}</div>;
}

/**
 * Puts a `position: fixed` element `OFFSET` of its own pixels below and right of a client point, or
 * above or left of it where that side would run past the window's edge.
 * A transformed ancestor makes itself the element's containing block, so `left`/`top` are read in
 * that ancestor's offset, scaled frame: the element is measured at two positions to find that frame,
 * since a scale read off `offsetWidth` is rounded. The pointer moves it every frame; nothing but an
 * inline position can follow it.
 */
function placeFixedAt(el: HTMLElement, x: number, y: number): void {
  const at = (left: number, top: number) => {
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
    return el.getBoundingClientRect();
  };
  const far = at(PROBE, PROBE);
  const origin = at(0, 0);
  const kx = (far.left - origin.left) / PROBE || 1;
  const ky = (far.top - origin.top) / PROBE || 1;
  const root = document.documentElement;
  const left = beside(x, origin.left, kx, origin.width, root.clientWidth || window.innerWidth);
  const top = beside(y, origin.top, ky, origin.height, root.clientHeight || window.innerHeight);
  at(left, top);
}

/**
 * Where on one axis, in the frame `origin + k·v`, an element `size` client px long goes beside the
 * client point `p`: after it, or before it when after would pass `limit`, and never before 0.
 */
function beside(p: number, origin: number, k: number, size: number, limit: number): number {
  const after = (p - origin) / k + OFFSET;
  if (origin + after * k + size <= limit) return after;
  const before = (p - origin) / k - OFFSET - size / Math.abs(k);
  return Math.max(before, -origin / k);
}
