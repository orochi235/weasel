import type { Point, Rect } from '@weasel-js/geom';
import {
  type CanvasSource,
  createCanvasSource,
  imageSizeOf,
  type LoupePoint,
  type LoupeSize,
  loupeExtent,
  type SourceCanvas,
  type SourceContext,
  sourceRegion,
} from '@weasel-js/loupe';
import { createPart } from '@weasel-js/registry';
import { contentBoxOf } from '@weasel-js/routing';
import {
  type Affine,
  composeAffine,
  NOWHERE,
  placementOf,
  type SourcePlacement,
  uprightPlacement,
} from './placement';
import { drawEnlarged, drawTurned, type PixelRect } from './sources/captureRect';
import { clearCell } from './sources/frameCell';
import { type PerAxis, patchSize } from './sources/lensAim';

/** A width and a height, in px. */
type Extent = { width: number; height: number };

/** Anything a lens can be pointed at for its pixels: a `CanvasSource`, a
 *  canvas, or a context on one. */
export type LoupeSourceTarget = CanvasSource | SourceCanvas | SourceContext;
/** A {@link LoupeSourceTarget}, or a function returning one once it exists. */
export type LoupeSource = LoupeSourceTarget | (() => LoupeSourceTarget | null | undefined);

function isCanvasSource(t: LoupeSourceTarget): t is CanvasSource {
  return 'capture' in t && 'retain' in t;
}

// One source per canvas or context, so a getter returning the same canvas
// every frame keeps one snapshot rather than minting a new one per call.
const made = createPart((target: SourceCanvas | SourceContext) => createCanvasSource(target));

/** `source` as a `CanvasSource`, or `null` while a getter has nothing yet. */
export function resolveLoupeSource(source: LoupeSource | undefined): CanvasSource | null {
  if (!source) return null;
  const target = typeof source === 'function' ? source() : source;
  if (!target) return null;
  if (isCanvasSource(target)) return target;
  return made(target);
}

/** Whether `c` is a canvas element, from this document or another's, such as a same-origin iframe's: `instanceof`
 *  fails across realms. */
const isCanvasElement = (c: SourceCanvas): c is HTMLCanvasElement => 'getBoundingClientRect' in c;

/** A scale with px to map: not flattened. A negative one is a reflection, and maps. */
const isScale = (k: number) => k !== 0 && Number.isFinite(k);

/**
 * Where a source's bitmap is shown over the lens's host: its own `box` if it has one, stretched upright with all of
 * it shown; else, for a canvas on the page, {@link placementOf}, which follows it through frames, transforms and
 * `object-fit`; else — for an offscreen canvas, or one not on the page — the whole host. Nothing is shown while the
 * host is flattened on an axis.
 */
export function sourcePlacementIn(source: CanvasSource, host: HTMLElement | null): SourcePlacement {
  // Client px over the host's own scale: a zoomed stage or a scaled ancestor shows it larger than it lays out.
  const box = host ? contentBoxOf(host) : null;
  // A host flattened on an axis has no px there, so no point maps into it and nothing is readable.
  if (box && !(isScale(box.scale.x) && isScale(box.scale.y))) return NOWHERE;
  const c = source.canvas;
  const natural = { width: c.width, height: c.height };
  const own = source.box?.();
  if (own) return uprightPlacement(own, natural);
  if (isCanvasElement(c) && c.isConnected) return placementOf(c, host);
  return uprightPlacement(
    { x: 0, y: 0, width: box?.width ?? c.width, height: box?.height ?? c.height },
    natural,
  );
}

/**
 * Where a source canvas sits over the lens's host, in the host's CSS px, as an upright rect: its own `box` if it has
 * one, else the bounds of the part of its bitmap the page shows, measured against the host, which have no area while
 * the canvas is not shown, else — for an offscreen canvas, or one not on the page — the whole host. A mirrored or
 * turned canvas has the same bounds as an upright one; {@link sourcePlacementIn} says how its pixels lie in them.
 */
export function sourceBoxIn(source: CanvasSource, host: HTMLElement | null): Rect {
  return sourcePlacementIn(source, host).box;
}

/** Whether `box` covers any area: a canvas that is not shown has none, and nothing to read. */
export const hasArea = (box: Rect): boolean =>
  box.width > 0 && box.height > 0 && Number.isFinite(box.width) && Number.isFinite(box.height);

/** Whether `placement` shows all of its bitmap. */
export const showsAll = ({ shown, natural, clip }: SourcePlacement): boolean =>
  !clip &&
  shown.x <= 0 &&
  shown.y <= 0 &&
  shown.x + shown.width >= natural.width &&
  shown.y + shown.height >= natural.height;

/** `placement`'s shown part in the px of a frame `backing` px in size. */
export function shownIn(placement: SourcePlacement, backing: Extent): PixelRect {
  const kx = placement.natural.width > 0 ? backing.width / placement.natural.width : 1;
  const ky = placement.natural.height > 0 ? backing.height / placement.natural.height : 1;
  const { x, y, width, height } = placement.shown;
  return { sx: x * kx, sy: y * ky, sw: width * kx, sh: height * ky };
}

/** The frame clip in backing pixels, if the placement has one. */
export function clipIn(placement: SourcePlacement, backing: Extent): readonly Point[] | undefined {
  return placement.clip?.map(({ x, y }) => ({
    x: (x * backing.width) / placement.natural.width,
    y: (y * backing.height) / placement.natural.height,
  }));
}

/** `placement.toBitmap` answering in the px of a frame `backing` px in size. */
export function toFrame(placement: SourcePlacement, backing: Extent): Affine {
  const kx = placement.natural.width > 0 ? backing.width / placement.natural.width : 1;
  const ky = placement.natural.height > 0 ? backing.height / placement.natural.height : 1;
  return composeAffine({ a: kx, b: 0, c: 0, d: ky, e: 0, f: 0 }, placement.toBitmap);
}

/** Enlarge the pixels of `source` around `aim` into a lens' own canvas, with smoothing off, in the orientation the page
 *  shows them, reading nothing outside the part `placement` shows. Leaves the lens clear while the source has no
 *  frame, or `placement` no area. */
export function drawSourceLens(
  ctx: CanvasRenderingContext2D,
  opts: {
    aim: LoupePoint;
    /** Lens px per host px, for both axes or each. */
    factor: PerAxis;
    diameter: LoupeSize;
    dpr: number;
    source: CanvasSource;
    placement: SourcePlacement;
  },
): void {
  const { aim, factor, diameter, dpr, source, placement } = opts;
  const { width, height } = loupeExtent(diameter);
  // The whole backing store, in device px: rounded up from the lens's extent, its last column can hold pixels too.
  clearCell(ctx);
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const frame = hasArea(placement.box) ? source.frame() : null;
  if (frame) {
    // The frame's own size: a capture taken before the canvas was resized still covers the box.
    const backing = imageSizeOf(frame);
    const size = { width, height };
    const box = placement.upright;
    if (box && !placement.clip) {
      drawEnlarged(
        ctx,
        frame,
        sourceRegion(aim, 1, patchSize(size, factor), box, backing),
        { x: backing.width / box.width, y: backing.height / box.height },
        { aim: { x: aim.x - box.x, y: aim.y - box.y }, factor, size, dpr },
        showsAll(placement) ? undefined : shownIn(placement, backing),
      );
    } else {
      drawTurned(
        ctx,
        frame,
        toFrame(placement, backing),
        shownIn(placement, backing),
        {
          aim,
          factor,
          size,
          dpr,
        },
        clipIn(placement, backing),
      );
    }
  }
  ctx.restore();
}
