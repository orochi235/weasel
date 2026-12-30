/// <reference path="../css-modules.d.ts" />
/**
 * The reason an in-flight gesture cannot land where it is, beside the pointer:
 * the DOM half of the `reason` overlay, which the canvas layers cannot paint
 * as text.
 */
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { canvasToClient, overlaysOf, type Dispatcher } from '@weasel-js/routing';
import { type View } from 'core/viewport/view';
import { viewScreenToWorld } from '@weasel-js/geom';
import type { CanvasProps } from './canvasProps';
import { surfaceWorldToClient } from './deps/surface';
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
  worldToClient?: CanvasProps['worldToClient'];
}

/** The pointer's client point, and what to say there. */
interface Shown { x: number; y: number; text: string }

/** Where one dispatcher's gestures are shown: a world point as a client point, or null where it cannot be placed. */
interface Source { dispatcher: Dispatcher; toClient: (canvas: HTMLElement, x: number, y: number) => readonly [number, number] | null }

/** The first `reason` overlay of the in-flight gestures, shown beside the pointer: the surface's, then each
 *  `<CanvasView>`'s, each placed through the camera of the view it runs in. */
export function GestureReason({ dispatcher, canvasRef, viewRef, canvasApi, worldToClient }: GestureReasonProps) {
  const [shown, setShown] = useState<Shown | null>(null);
  const registry = useOptionalViewRegistry();
  const views = useSyncExternalStore(registry?.subscribe ?? NO_SUBSCRIBE, registry?.getVersion ?? NO_VERSION);
  useEffect(() => {
    const sources: Source[] = [];
    if (dispatcher) {
      sources.push({
        dispatcher,
        toClient: (canvas, x, y) => surfaceWorldToClient(canvas, viewRef.current, x, y, worldToClient),
      });
    }
    for (const r of registry?.list() ?? []) {
      sources.push({
        dispatcher: r.target.dispatcher,
        toClient: (canvas, x, y) => {
          const at = r.worldToCanvas(x, y);
          if (!worldToClient) return canvasToClient(canvas, at.x, at.y);
          const world = viewScreenToWorld(viewRef.current, at);
          return worldToClient(canvas, world.x, world.y);
        },
      });
    }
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
  }, [dispatcher, canvasRef, viewRef, registry, views, canvasApi, worldToClient]);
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
