import { fixedSeat } from '@weasel-js/gestures';
import { canvasToClient, clientToCanvas } from '@weasel-js/routing';
import { type RefObject, useLayoutEffect, useState } from 'react';
import { labBodyOf } from '../../lab/labBody';
import type { LoupePoint } from '../lens/lensTypes';

/** Where a lite lens is drawn, measured off the host after each render that moves it. */
export interface LitePlacement {
  /** The element the bubble renders into: the lab body around the host, else the nearest portal host. */
  into: HTMLElement;
  /** Whether the bubble is fixed to the viewport, as it is outside a lab. */
  fixed: boolean;
  /** The lens's center in `into`'s px, or in the fixed seat's when `fixed`. */
  aim: LoupePoint;
  /** What the lens shows, in client px. */
  reticle: LoupePoint;
  dpr: number;
}

/** `p`, a point in `host`'s own px, in client px. */
export function clientPointIn(host: HTMLElement | null, p: LoupePoint): LoupePoint {
  if (!host) return p;
  const [x, y] = canvasToClient(host, p.x, p.y);
  return { x, y };
}

/** Where a lens over `host` centered on `center` and showing `shows` (both host px) is drawn. */
function placementOf(host: HTMLElement, center: LoupePoint, shows: LoupePoint): LitePlacement {
  const client = clientPointIn(host, center);
  const reticle = clientPointIn(host, shows);
  const dpr = host.ownerDocument.defaultView?.devicePixelRatio ?? 1;
  const body = labBodyOf(host);
  if (body) {
    const [x, y] = clientToCanvas(body, client.x, client.y);
    return { into: body, fixed: false, aim: { x, y }, reticle, dpr };
  }
  const seat = fixedSeat(host);
  const aim = { x: (client.x - seat.left) / seat.scale.x, y: (client.y - seat.top) / seat.scale.y };
  return { into: seat.host, fixed: true, aim, reticle, dpr };
}

/** The lens's placement while it is `visible`, measured in a layout effect so the render reads only state. */
export function useLitePlacement(
  host: RefObject<HTMLElement | null>,
  visible: boolean,
  center: LoupePoint,
  shows: LoupePoint,
): LitePlacement | null {
  const [placement, setPlacement] = useState<LitePlacement | null>(null);
  const { x: cx, y: cy } = center;
  const { x: sx, y: sy } = shows;
  useLayoutEffect(() => {
    const el = host.current;
    setPlacement(visible && el ? placementOf(el, { x: cx, y: cy }, { x: sx, y: sy }) : null);
  }, [host, visible, cx, cy, sx, sy]);
  return placement;
}
