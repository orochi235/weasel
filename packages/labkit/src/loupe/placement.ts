import type { Point, Rect } from '@weasel-js/geom';
import { contentBoxOf } from '@weasel-js/routing';
import {
  composedParent,
  contentOf,
  elementMapOf,
  framesTo,
  isFrame,
  type Linear,
} from './elementMap';
import { objectOffset } from './objectPosition';

import { clipViewport, hasPolygonArea, polygonBounds, rectPolygon } from './placementClip';

/** A 2D affine map, as a `DOMMatrix` lays one out: x' = a·x + c·y + e, y' = b·x + d·y + f. */
export interface Affine {
  readonly a: number;
  readonly b: number;
  readonly c: number;
  readonly d: number;
  readonly e: number;
  readonly f: number;
}

/** `p` through `m`. */
export const applyAffine = (m: Affine, p: { x: number; y: number }): { x: number; y: number } => ({
  x: m.a * p.x + m.c * p.y + m.e,
  y: m.b * p.x + m.d * p.y + m.f,
});

/** `m` after `n`: a point goes through `n`, then `m`. */
export const composeAffine = (m: Affine, n: Affine): Affine => ({
  a: m.a * n.a + m.c * n.b,
  b: m.b * n.a + m.d * n.b,
  c: m.a * n.c + m.c * n.d,
  d: m.b * n.c + m.d * n.d,
  e: m.a * n.e + m.c * n.f + m.e,
  f: m.b * n.e + m.d * n.f + m.f,
});

/** The inverse of `m`, or null where it flattens the plane. */
export function invertAffine(m: Affine): Affine | null {
  const det = m.a * m.d - m.b * m.c;
  if (det === 0 || !Number.isFinite(det)) return null;
  return {
    a: m.d / det,
    b: -m.b / det,
    c: -m.c / det,
    d: m.a / det,
    e: (m.c * m.f - m.d * m.e) / det,
    f: (m.b * m.e - m.a * m.f) / det,
  };
}

const linear = (m: Linear, e = 0, f = 0): Affine => ({ a: m[0], b: m[1], c: m[2], d: m[3], e, f });
const shift = (e: number, f: number): Affine => ({ a: 1, b: 0, c: 0, d: 1, e, f });
const stretch = (x: number, y: number): Affine => ({ a: x, b: 0, c: 0, d: y, e: 0, f: 0 });

/**
 * Where a source's bitmap is shown over a lens host. Every reader of a source's pixels (the lens drawing it, the
 * eyedropper sampling it, a capture for the pixel grid) goes through one, so a pick reads what the lens draws.
 */
export interface SourcePlacement {
  /** Host px, as `aimIn` measures them, to px of the source's bitmap at {@link natural} size. Mirrors and turns the
   *  page gives the canvas are in it. */
  readonly toBitmap: Affine;
  /** The bitmap's size `toBitmap` answers in: the canvas's own `width` and `height`. A frame of another size (a
   *  capture from before a resize) is read at the same place, scaled. */
  readonly natural: { readonly width: number; readonly height: number };
  /** The part of the bitmap the page shows, in the px of {@link natural}: inside the bitmap, and inside the canvas's
   *  content box and any intervening frame viewport. When clipped to a polygon, this is its bounds. */
  readonly shown: Rect;
  /** The visible polygon in natural bitmap px when a frame cuts the bitmap. */
  readonly clip?: readonly Point[];
  /** Where the whole bitmap lies in host px while `toBitmap` only scales each axis by a positive amount and offsets
   *  it: the bitmap is stretched upright over this rect. Null when the page mirrors or turns it. */
  readonly upright: Rect | null;
  /** The upright bounds of {@link shown} in host px. No area while the source is not shown. */
  readonly box: Rect;
}

/** Nothing shown: no area, and nothing to read. */
export const NOWHERE: SourcePlacement = {
  toBitmap: { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 },
  natural: { width: 0, height: 0 },
  shown: { x: 0, y: 0, width: 0, height: 0 },
  upright: null,
  box: { x: 0, y: 0, width: 0, height: 0 },
};

/** A placement stretching a `natural`-sized bitmap upright over `rect`, with all of it shown. */
export function uprightPlacement(
  rect: Rect,
  natural: { width: number; height: number },
): SourcePlacement {
  const kx = rect.width > 0 ? natural.width / rect.width : 0;
  const ky = rect.height > 0 ? natural.height / rect.height : 0;
  return {
    toBitmap: { a: kx, b: 0, c: 0, d: ky, e: -rect.x * kx, f: -rect.y * ky },
    natural,
    shown: { x: 0, y: 0, width: natural.width, height: natural.height },
    upright: rect,
    box: rect,
  };
}

/** Where `el` draws a `natural`-sized bitmap in a `content`-sized content box, in content px, by its computed
 *  `object-fit` and `object-position`. */
export function fittedRect(
  el: Element,
  content: { width: number; height: number },
  natural: { width: number; height: number },
): Rect {
  const style = (el.ownerDocument.defaultView ?? window).getComputedStyle(el);
  const fit = style.objectFit || 'fill';
  const fill = fit === 'fill' || !(natural.width > 0 && natural.height > 0);
  const contain = Math.min(content.width / natural.width, content.height / natural.height);
  const k =
    fit === 'contain'
      ? contain
      : fit === 'cover'
        ? Math.max(content.width / natural.width, content.height / natural.height)
        : fit === 'scale-down'
          ? Math.min(1, contain)
          : 1;
  const width = fill ? content.width : natural.width * k;
  const height = fill ? content.height : natural.height * k;
  const position = objectOffset(
    style.objectPosition,
    content.width - width,
    content.height - height,
  );
  return { ...position, width, height };
}

/** `a` and `b` overlapping; no area where they do not. */
function intersect(a: Rect, b: Rect): Rect {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const right = Math.min(a.x + a.width, b.x + b.width);
  const bottom = Math.min(a.y + a.height, b.y + b.height);
  return { x, y, width: Math.max(0, right - x), height: Math.max(0, bottom - y) };
}

/** The upright bounds of `r` through `m`. */
function boundsThrough(m: Affine, r: Rect): Rect {
  return polygonBounds(rectPolygon(r).map((point) => applyAffine(m, point)));
}

const CHECK: CheckVisibilityOptions = { visibilityProperty: true, checkVisibilityCSS: true };

/** Whether the page draws `el`, as `checkVisibility` answers, or its computed style where that is missing (jsdom):
 *  not `display: none` on it or above it, not `visibility` hidden or collapsed, and not inside a
 *  `content-visibility: hidden` element. Opacity does not hide it. */
export function isDrawn(el: Element): boolean {
  if (typeof el.checkVisibility === 'function') return el.checkVisibility(CHECK);
  const view = el.ownerDocument.defaultView;
  if (!view) return true;
  const own = view.getComputedStyle(el);
  if (own.display === 'none' || own.visibility === 'hidden' || own.visibility === 'collapse')
    return false;
  for (let up = composedParent(el); up; up = composedParent(up)) {
    const style = view.getComputedStyle(up);
    if (style.display === 'none' || style.getPropertyValue('content-visibility') === 'hidden')
      return false;
  }
  return true;
}

/** From a frame's document client px to its parent's client px. */
export function frameContentMap(frame: HTMLIFrameElement): Affine | null {
  return frameGeometry(frame)?.map ?? null;
}

function frameGeometry(frame: HTMLIFrameElement) {
  if (!isDrawn(frame)) return null;
  const map = elementMapOf(frame);
  if (!map) return null;
  const offset = contentOf(frame, map);
  return {
    ...offset,
    map: composeAffine(linear(map.m, map.left, map.top), shift(offset.x, offset.y)),
  };
}

/** From a frame's document client px to the client px of a document holding it. */
export function frameMapTo(frame: HTMLIFrameElement, outer: Document): Affine | null {
  return framePathTo(framesTo(frame, outer), outer)?.map ?? null;
}

interface FrameViewport {
  readonly fromSource: Affine;
  readonly width: number;
  readonly height: number;
}

function framePathTo(frames: readonly HTMLIFrameElement[], outer: Document) {
  let map = shift(0, 0);
  const viewports: FrameViewport[] = [];
  for (const frame of frames) {
    const step = frameGeometry(frame);
    if (!step) return null;
    viewports.push({ width: step.width, height: step.height, fromSource: map });
    map = composeAffine(step.map, map);
    if (frame.ownerDocument === outer) break;
  }
  return frames.some((frame) => frame.ownerDocument === outer) ? { map, viewports } : null;
}

function frameAncestors(doc: Document): HTMLIFrameElement[] {
  const frames: HTMLIFrameElement[] = [];
  for (
    let frame = doc.defaultView?.frameElement;
    frame && isFrame(frame);
    frame = frame.ownerDocument.defaultView?.frameElement
  ) {
    frames.push(frame);
  }
  return frames;
}

function outOfFrames(from: Document, outer: Document) {
  const identity = { map: shift(0, 0), viewports: [] };
  if (from === outer) return identity;
  const source = frameAncestors(from);
  const host = frameAncestors(outer);
  const hostDocs = new Set([outer, ...host.map((frame) => frame.ownerDocument)]);
  const shared = [from, ...source.map((frame) => frame.ownerDocument)].find((doc) =>
    hostDocs.has(doc),
  );
  if (!shared) return source.length ? null : identity;
  const up = shared === from ? identity : framePathTo(source, shared);
  const down = shared === outer ? identity : framePathTo(host, shared);
  const inverse = down && invertAffine(down.map);
  return up && inverse ? { map: composeAffine(inverse, up.map), viewports: up.viewports } : null;
}

const isUpright = (m: Affine) => m.b === 0 && m.c === 0 && m.a > 0 && m.d > 0;

/**
 * How a canvas element on the page is placed over `host`: an invertible map from host px to the canvas's bitmap px,
 * composed of (1) host px to client px of the host's document, through the host's content box and scale, as `aimIn`
 * measures them; (2) out through each same-origin frame between that document and the canvas's, as the frame is
 * drawn (`elementMapOf`, which reads mirrors, turns and CSS zoom); (3) client px to the canvas's own layout px,
 * through its transform and its ancestors' (`transform` and the individual `rotate` and `scale` properties); and
 * (4) layout px to bitmap px through its border and padding, then its computed `object-fit` and `object-position`,
 * with its own `width` and `height` as the bitmap's natural size. Only the part of the bitmap inside the content box
 * is shown, so a letterbox reads nothing and a bitmap `cover` or `none` lets overflow is read only where it shows.
 *
 * An upright canvas in the host's document is measured from its content box as before, so it gives the same numbers.
 * Answers {@link NOWHERE} while the page does not draw the canvas (`visibility: hidden`, `display: none`, inside a
 * `content-visibility: hidden` element or a hidden frame; opacity does not count), and while the canvas, or a frame
 * it lies in, is flattened, when there is no map to undo.
 */
export function placementOf(canvas: HTMLCanvasElement, host: HTMLElement | null): SourcePlacement {
  const natural = { width: canvas.width, height: canvas.height };
  if (!(natural.width > 0 && natural.height > 0) || !isDrawn(canvas)) return NOWHERE;
  const hb = host ? contentBoxOf(host) : null;
  const hs = hb?.scale ?? { x: 1, y: 1 };
  const outer =
    host?.ownerDocument ??
    frameAncestors(canvas.ownerDocument).at(-1)?.ownerDocument ??
    canvas.ownerDocument;
  const frames = outOfFrames(canvas.ownerDocument, outer);
  const map = elementMapOf(canvas);
  if (!frames || !map) return NOWHERE;
  const r = contentBoxOf(canvas);
  if (canvas.ownerDocument === outer && isUpright(linear(map.m))) {
    // Upright in the host's own document: its content box, which the bitmap is fitted into.
    const fit = fittedRect(canvas, r, natural);
    const image = {
      x: (r.left + fit.x * r.scale.x - (hb?.left ?? 0)) / hs.x,
      y: (r.top + fit.y * r.scale.y - (hb?.top ?? 0)) / hs.y,
      width: (fit.width * r.scale.x) / hs.x,
      height: (fit.height * r.scale.y) / hs.y,
    };
    const placed = uprightPlacement(image, natural);
    const shown = shownOf(fit, r, natural);
    if (shown === null) return placed;
    if (!(shown.width > 0 && shown.height > 0)) return NOWHERE;
    const kx = image.width / natural.width;
    const ky = image.height / natural.height;
    const box = {
      x: image.x + shown.x * kx,
      y: image.y + shown.y * ky,
      width: shown.width * kx,
      height: shown.height * ky,
    };
    return { ...placed, shown, box };
  }
  // Bitmap px → content px → the canvas's border-box px → its document's client px → the host's → host px.
  const size = contentOf(canvas, map);
  const fit = fittedRect(canvas, size, natural);
  const fromBitmapToSource = composeAffine(
    linear(map.m, map.left, map.top),
    composeAffine(
      shift(size.x + fit.x, size.y + fit.y),
      stretch(fit.width / natural.width, fit.height / natural.height),
    ),
  );
  const toHost = composeAffine(
    stretch(1 / hs.x, 1 / hs.y),
    shift(-(hb?.left ?? 0), -(hb?.top ?? 0)),
  );
  const fromBitmap = composeAffine(toHost, composeAffine(frames.map, fromBitmapToSource));
  const toBitmap = invertAffine(fromBitmap);
  if (!toBitmap) return NOWHERE;
  const whole = { x: 0, y: 0, ...natural };
  const shown = shownOf(fit, size, natural) ?? whole;
  if (!(shown.width > 0 && shown.height > 0)) return NOWHERE;
  const upright = isUpright(fromBitmap) ? boundsThrough(fromBitmap, whole) : null;
  const placement = { toBitmap, natural, shown, upright, box: boundsThrough(fromBitmap, shown) };
  if (!frames.viewports.length) return placement;
  const corners = rectPolygon(shown);
  let clip: readonly Point[] = corners;
  for (const viewport of frames.viewports) {
    const toClient = composeAffine(viewport.fromSource, fromBitmapToSource);
    clip = clipViewport(
      clip,
      (point) => applyAffine(toClient, point),
      viewport.width,
      viewport.height,
    );
    if (!hasPolygonArea(clip)) return NOWHERE;
  }
  if (clip === corners) return placement;
  return {
    ...placement,
    clip,
    shown: polygonBounds(clip),
    box: polygonBounds(clip.map((point) => applyAffine(fromBitmap, point))),
  };
}

/** The part of a `natural`-sized bitmap fitted at `fit` that a `content`-sized box shows, in bitmap px; null where
 *  the box shows all of it. */
function shownOf(
  fit: Rect,
  content: { width: number; height: number },
  natural: { width: number; height: number },
): Rect | null {
  const inside =
    fit.x >= 0 &&
    fit.y >= 0 &&
    fit.x + fit.width <= content.width &&
    fit.y + fit.height <= content.height;
  if (!(fit.width > 0 && fit.height > 0)) return { x: 0, y: 0, width: 0, height: 0 };
  if (inside) return null;
  const kx = natural.width / fit.width;
  const ky = natural.height / fit.height;
  return intersect(
    { x: 0, y: 0, ...natural },
    { x: -fit.x * kx, y: -fit.y * ky, width: content.width * kx, height: content.height * ky },
  );
}
