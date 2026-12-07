import type { Rect } from '@weasel-js/geom';
import {
  type CanvasSource,
  createCanvasSource,
  type LoupePoint,
  type LoupeSize,
  loupeExtent,
  type SourceCanvas,
  type SourceContext,
  sourceRegion,
} from '@weasel-js/loupe';
import { createPart } from '@weasel-js/registry';
import { contentBoxOf } from '@weasel-js/routing';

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

/**
 * Where a source canvas sits over the lens's host, in the host's CSS px: its
 * own `box` if it has one, else the canvas's content box measured against the
 * host, which has no area while the canvas is not shown, else — for an
 * offscreen canvas, or one not on the page — the whole host.
 */
export function sourceBoxIn(source: CanvasSource, host: HTMLElement | null): Rect {
  const own = source.box?.();
  if (own) return own;
  // Client px over the host's own scale: a zoomed stage or a scaled ancestor shows it larger than it lays out.
  const box = host ? contentBoxOf(host) : null;
  const c = source.canvas;
  if (isCanvasElement(c) && c.isConnected) {
    // Its content box, which its buffer is stretched across: a border or padding on the canvas draws no pixels.
    const r = contentBoxOf(c);
    const scale = box?.scale ?? { x: 1, y: 1 };
    return {
      x: (r.left - (box?.left ?? 0)) / scale.x,
      y: (r.top - (box?.top ?? 0)) / scale.y,
      width: (r.width * r.scale.x) / scale.x,
      height: (r.height * r.scale.y) / scale.y,
    };
  }
  return { x: 0, y: 0, width: box?.width ?? c.width, height: box?.height ?? c.height };
}

type Sized = Partial<
  Record<
    | 'videoWidth'
    | 'videoHeight'
    | 'naturalWidth'
    | 'naturalHeight'
    | 'displayWidth'
    | 'displayHeight',
    number
  >
> & { width?: unknown; height?: unknown };

/** A length an image source states, as a number: an `<svg:image>` states an animated length. */
const lengthOf = (v: unknown): number =>
  typeof v === 'number' ? v : ((v as { baseVal?: { value?: number } } | null)?.baseVal?.value ?? 0);

/** The size `drawImage` reads `image` at: a video's or image's intrinsic size, which its `width` and `height`
 *  (attributes, or zero) need not be. */
export function imageSizeOf(image: CanvasImageSource): { width: number; height: number } {
  const i = image as Sized;
  if (typeof i.videoWidth === 'number') return { width: i.videoWidth, height: i.videoHeight ?? 0 };
  if (typeof i.naturalWidth === 'number')
    return { width: i.naturalWidth, height: i.naturalHeight ?? 0 };
  if (typeof i.displayWidth === 'number')
    return { width: i.displayWidth, height: i.displayHeight ?? 0 };
  return { width: lengthOf(i.width), height: lengthOf(i.height) };
}

/** Whether `box` covers any area: a canvas that is not shown has none, and nothing to read. */
export const hasArea = (box: Rect): boolean => box.width > 0 && box.height > 0;

/** Enlarge the pixels of `source` around `aim` into a lens' own canvas, with
 *  smoothing off. Leaves the lens clear while the source has no frame, or `box` no area. */
export function drawSourceLens(
  ctx: CanvasRenderingContext2D,
  opts: {
    aim: LoupePoint;
    factor: number;
    diameter: LoupeSize;
    dpr: number;
    source: CanvasSource;
    box: Rect;
  },
): void {
  const { aim, factor, diameter, dpr, source, box } = opts;
  const { width, height } = loupeExtent(diameter);
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const frame = hasArea(box) ? source.frame() : null;
  if (frame) {
    // The frame's own size: a capture taken before the canvas was resized still covers the box.
    const { sx, sy, sw, sh } = sourceRegion(aim, factor, diameter, box, imageSizeOf(frame));
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(frame, sx, sy, sw, sh, 0, 0, width, height);
  }
  ctx.restore();
}
