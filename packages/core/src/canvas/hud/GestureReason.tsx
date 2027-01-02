/// <reference path="../../css-modules.d.ts" />
/**
 * The reason an in-flight gesture cannot land where it is, beside the pointer:
 * the DOM half of the `reason` overlay, which the canvas layers cannot paint
 * as text.
 */
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { overlaysOf, type Dispatcher } from '@weasel-js/routing';
import { type View } from 'core/viewport/view';
import { viewScreenToWorld } from '@weasel-js/geom';
import type { CanvasProps } from '../surface/canvasProps';
import { surfaceCanvasToClient, surfaceWorldToClient } from '../deps/surface';
import { resolveOverlays } from 'interactions/actions/previews/resolveOverlays';
import type { CanvasExtensionApi } from '../extension/canvasExtension';
import { useOptionalViewRegistry } from '../subviews/viewRegistry';
import s from './GestureReason.module.css';

const NO_SUBSCRIBE = () => () => {};
const NO_VERSION = () => 0;

/** How far below and right of the pointer the reason sits, in CSS pixels. */
const OFFSET = 14;
/** How far to move the tag when measuring its frame, in its own pixels. */
const PROBE = 1000;

export interface GestureReasonProps {
  dispatcher: Dispatcher | null | undefined;
  canvasRef: RefObject<HTMLElement | null>;
  viewRef: RefObject<View>;
  /** The canvas whose paints re-place the tag, so it follows a camera that moves with no gesture
   *  publishing: the surface's or a `<CanvasView>`'s. */
  canvasApi?: (Pick<CanvasExtensionApi, 'subscribeFrame'> & Partial<Pick<CanvasExtensionApi, 'surface' | 'getSurfaceRect'>>) | null;
  worldToClient?: CanvasProps['worldToClient'];
  detached?: boolean;
}

/** The pointer's client point, and what to say there. */
interface Shown { x: number; y: number; text: string }

/** Where one dispatcher's gestures are shown: a world point as a client point, or null where it cannot be placed. */
interface Source { dispatcher: Dispatcher; toClient: (canvas: HTMLElement, x: number, y: number) => readonly [number, number] | null }

/** The first `reason` overlay of the in-flight gestures, shown beside the pointer: the surface's, then each
 *  `<CanvasView>`'s, each placed through the camera of the view it runs in. */
export function GestureReason({ dispatcher, canvasRef, viewRef, canvasApi, worldToClient, detached }: GestureReasonProps) {
  const [shown, setShown] = useState<Shown | null>(null);
  const registry = useOptionalViewRegistry();
  const views = useSyncExternalStore(registry?.subscribe ?? NO_SUBSCRIBE, registry?.getVersion ?? NO_VERSION);
  useEffect(() => {
    const sources: Source[] = [];
    const attached = detached ? null : canvasApi;
    if (dispatcher) {
      sources.push({
        dispatcher,
        toClient: (canvas, x, y) => surfaceWorldToClient(canvas, viewRef.current, x, y, worldToClient, attached),
      });
    }
    for (const r of registry?.list() ?? []) {
      sources.push({
        dispatcher: r.target.dispatcher,
        toClient: (canvas, x, y) => {
          const at = r.worldToCanvas(x, y);
          if (!worldToClient) return surfaceCanvasToClient(canvas, at.x, at.y, attached);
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
  }, [dispatcher, canvasRef, viewRef, registry, views, canvasApi, worldToClient, detached]);
  const tagRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (tagRef.current && shown) placeFixedAt(tagRef.current, shown.x, shown.y);
  }, [shown]);
  if (shown === null) return null;
  return <div ref={tagRef} role="status" className={s.reason}>{shown.text}</div>;
}

/** Place the tag in client pixels, then convert to its fixed containing block's coordinates. */
function placeFixedAt(el: HTMLElement, x: number, y: number): void {
  const at = (left: number, top: number) => {
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
    return el.getBoundingClientRect();
  };
  const origin = at(0, 0);
  const right = at(PROBE, 0);
  const down = at(0, PROBE);
  const xx = (right.left - origin.left) / PROBE;
  const xy = (right.top - origin.top) / PROBE;
  const yx = (down.left - origin.left) / PROBE;
  const yy = (down.top - origin.top) / PROBE;
  const { documentElement: root, defaultView: view } = el.ownerDocument;
  const width = root.clientWidth || view?.innerWidth || Infinity;
  const height = root.clientHeight || view?.innerHeight || Infinity;
  const left = beside(x, OFFSET * (Math.hypot(xx, xy) || 1), origin.width, width) - origin.left;
  const top = beside(y, OFFSET * (Math.hypot(yx, yy) || 1), origin.height, height) - origin.top;
  const det = xx * yy - xy * yx;
  if (det === 0) {
    at(left, top);
    return;
  }
  at((yy * left - yx * top) / det, (xx * top - xy * left) / det);
}

function beside(point: number, offset: number, size: number, limit: number): number {
  const after = point + offset;
  return after + size <= limit ? Math.max(0, after) : Math.max(0, point - offset - size);
}
