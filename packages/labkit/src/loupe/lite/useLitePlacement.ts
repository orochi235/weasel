import { subscribePortalHosts } from '@weasel-js/gestures';
import { watchDevicePixelRatio } from '@weasel-js/react';
import { canvasToClient, clientToCanvasRect, layoutBoxOf } from '@weasel-js/routing';
import { type RefObject, useEffect, useLayoutEffect, useReducer, useState } from 'react';
import { labBodyOf } from '../../lab/labBody';
import type { LoupePoint } from '../lens/lensTypes';
import { lensMirror } from '../sources/lensAim';
import { type CarriedTheme, isCarried, liteSeatOf } from './liteSeat';
import type { LoupeLens } from './types';
import { useHostMoves } from './useHostMoves';

/** Where a lite lens is drawn, measured off the host after each render that moves it. */
export interface LitePlacement {
  lens: LoupeLens;
  /** The element the bubble renders into: the lab body around the host, else the nearest portal host. */
  into: HTMLElement;
  /** Whether the bubble is fixed to the viewport, as it is outside a lab. */
  fixed: boolean;
  /** Whether the bubble is to be shown in the browser's top layer, where no ancestor clips or transforms it. */
  topLayer: boolean;
  /** The lens's center in `into`'s px, or in the fixed seat's when `fixed`. */
  aim: LoupePoint;
  /** What the lens shows, in client px. */
  reticle: LoupePoint;
  /** Host px per `into`'s px on each axis: what the lens's host-px width and height are multiplied by to draw it at
   *  the size the host shows it, under an ancestor scale the host and the portal do not share. */
  scale: LoupePoint;
  /** Client px per `into`'s px on each axis, negative on one a reflection runs backward. */
  slotScale: LoupePoint;
  /** The axes on which the host and `into` run opposite ways on the page. */
  mirrored: { x: boolean; y: boolean };
  dpr: number;
  /** The theme the bubble carries from a themed host it cannot be drawn in, as a canvas. */
  carried: CarriedTheme;
}

const NOTHING_CARRIED: CarriedTheme = new Map();

/** `p`, a point in `host`'s own px, in client px. */
export function clientPointIn(host: HTMLElement | null, p: LoupePoint): LoupePoint {
  if (!host) return p;
  const [x, y] = canvasToClient(host, p.x, p.y);
  return { x, y };
}

/** `host`'s client scale over `into`'s, axis by axis, as sizes: a reflection on either enlarges as much. 1 on an axis
 *  either flattens. */
function ratioOf(host: LoupePoint, into: LoupePoint): LoupePoint {
  const axis = (h: number, i: number) => (h !== 0 && i !== 0 ? Math.abs(h) / Math.abs(i) : 1);
  return { x: axis(host.x, into.x), y: axis(host.y, into.y) };
}

/** Where a lens over `host` centered on `center` and showing `shows` (both host px) is drawn, at `density`, the last
 *  one the display reported, or the host window's own before any report, and outside the top layer once that `refused`
 *  it. Null while a transform flattens what it would be drawn in. */
function placementOf(
  host: HTMLElement,
  lens: LoupeLens,
  density: number | null,
  refused: boolean,
): LitePlacement | null {
  const client = clientPointIn(host, lens.center);
  const reticle = clientPointIn(host, lens.shows);
  const dpr = density ?? host.ownerDocument.defaultView?.devicePixelRatio ?? 1;
  const hostScale = layoutBoxOf(host).scale;
  const body = labBodyOf(host);
  if (body) {
    // The bubble is positioned absolutely in the body: from inside its border, in its scrolled content.
    const box = layoutBoxOf(body);
    const at = clientToCanvasRect(box, client.x, client.y);
    if (!at) return null;
    const aim = {
      x: at[0] - body.clientLeft + body.scrollLeft,
      y: at[1] - body.clientTop + body.scrollTop,
    };
    return {
      lens,
      into: body,
      fixed: false,
      topLayer: false,
      aim,
      reticle,
      dpr,
      scale: ratioOf(hostScale, box.scale),
      slotScale: { x: box.scale.x, y: box.scale.y },
      mirrored: lensMirror(hostScale, box.scale),
      carried: NOTHING_CARRIED,
    };
  }
  const seat = liteSeatOf(host, refused);
  const aim = seat.toLocal(client.x, client.y);
  const scale = ratioOf(hostScale, seat.scale);
  const { host: into, scale: slotScale, topLayer, carried } = seat;
  const mirrored = lensMirror(hostScale, slotScale);
  return { lens, into, fixed: true, topLayer, aim, reticle, dpr, scale, slotScale, mirrored, carried };
}

/** The lens's placement while it is `visible`, measured in a layout effect so the render reads only state, and again
 *  when the display's density changes, the host moves under a still lens, or an element above it gains, loses, or
 *  changes a theme. `refused` says the browser would not show it in the top layer. */
export function useLitePlacement(
  host: RefObject<HTMLElement | null>,
  visible: boolean,
  lens: LoupeLens,
  refused: boolean,
): LitePlacement | null {
  const [placement, setPlacement] = useState<LitePlacement | null>(null);
  const [density, setDensity] = useState<number | null>(null);
  const [moves, moved] = useReducer((n: number) => n + 1, 0);
  useHostMoves(host, visible, moved);
  const { center: { x: cx, y: cy }, shows: { x: sx, y: sy }, width, height, factor, shape } = lens;
  useEffect(() => {
    if (!visible) return;
    const view = host.current?.ownerDocument.defaultView;
    const off = watchDevicePixelRatio(setDensity, view);
    return () => {
      off();
      setDensity(null);
    };
  }, [host, visible]);
  useEffect(() => {
    const el = host.current;
    if (!visible || !el) return;
    const off = subscribePortalHosts(el, moved);
    // The host may itself be what the lens carries its theme from, on axes that make no element a portal host.
    const own = new MutationObserver((records) => {
      if (records.some((r) => isCarried(r.attributeName))) moved();
    });
    own.observe(el, { attributes: true });
    return () => {
      off();
      own.disconnect();
    };
  }, [host, visible]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `moves` counts the host's moves and theme changes, each of which re-places the lens
  useLayoutEffect(() => {
    const el = host.current;
    const placed =
      visible && el ? placementOf(el, { center: { x: cx, y: cy }, shows: { x: sx, y: sy }, width, height, factor, shape }, density, refused) : null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the placement comes from the host's measured box, which only a layout effect may read
    setPlacement(placed);
  }, [host, visible, cx, cy, sx, sy, width, height, factor, shape, density, refused, moves]);
  return placement;
}
