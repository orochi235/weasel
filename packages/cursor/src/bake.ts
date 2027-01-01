import { closeCssComment } from './cssTokens';
import { fallbackKeyword } from './fallback';
import { FIT_EPSILON, cursorOverflow, rotationFitsInBox } from './fit';
import { readCursorPath } from './path';
import { chromeLineWidthScale, cursorPaintOps } from './paint';
import type { CursorPaintOp } from './paint';
import { CURSOR_ANGLE_STEPS, CURSOR_MAX_CSS_PX, glyphPaths } from './types';
import type { CursorGlyph } from './types';
import { wrapPositive } from '@weasel-js/geom';
import { createPart } from '@weasel-js/registry';

/** How {@link bakeCursor} renders a glyph. */
export interface BakeOptions {
  /** Glyph box size in CSS px. The image may include extra pixels around the box to fit the halo and the hotspot.
   *  Default 24 for an omitted, nonpositive, or NaN size. A size or padded image past
   *  {@link CURSOR_MAX_CSS_PX} throws, including a size of positive infinity. */
  readonly size?: number;
  /** Clockwise rotation in radians about the box centre, quantized to
   *  {@link CURSOR_ANGLE_STEPS} steps. Default 0. One that turns a glyph not fitting its box at every rotation
   *  throws. */
  readonly angle?: number;
  /** Keyword drawn if the browser rejects the image, optionally after `url(…)` or URL-based `image-set(…)` images of its own. CSS comments may separate tokens. Default 'default',
   *  also for a blank one; one that does not end a `cursor` value that way throws. */
  readonly fallback?: string;
}

function refuseOverCap(size: number): void {
  if (size > CURSOR_MAX_CSS_PX) {
    throw new RangeError(
      `cursor size ${size} exceeds the ${CURSOR_MAX_CSS_PX}px cap: the browser ` +
        `would drop the image and silently fall back. Use the painted tier.`,
    );
  }
}

/** The CSS px a glyph bakes at: `size` when it is a finite positive number, 24 otherwise, as a spec's size reads.
 *  Throws a `RangeError` past {@link CURSOR_MAX_CSS_PX}, `Infinity` included. */
export function bakeSize(size: number | undefined): number {
  if (size !== undefined) refuseOverCap(size);
  return size !== undefined && Number.isFinite(size) && size > 0 ? size : 24;
}

const CURSOR_KEYWORDS = new Set([
  'auto', 'default', 'none', 'context-menu', 'help', 'pointer', 'progress', 'wait', 'cell', 'crosshair', 'text',
  'vertical-text', 'alias', 'copy', 'move', 'no-drop', 'not-allowed', 'grab', 'grabbing', 'all-scroll', 'col-resize',
  'row-resize', 'n-resize', 'e-resize', 's-resize', 'w-resize', 'ne-resize', 'nw-resize', 'se-resize', 'sw-resize',
  'ew-resize', 'ns-resize', 'nesw-resize', 'nwse-resize', 'zoom-in', 'zoom-out',
  // Aliases Chrome and Safari still parse.
  '-webkit-grab', '-webkit-grabbing', '-webkit-zoom-in', '-webkit-zoom-out',
]);

/** The baked image's fallback cursor. Accepts a cursor keyword, optionally following URL images or
 *  URL-based image sets with hotspots. CSS comments may separate tokens, and one the end leaves open is closed.
 *  Blank values use 'default', and invalid lists throw a RangeError. */
export function bakeFallback(fallback: string | undefined): string {
  // Blank as CSS reads it, not as `trim` does: a nonbreaking space is an identifier, and no keyword.
  if (fallback === undefined) return 'default';
  const keyword = fallbackKeyword(fallback);
  if (keyword === '') return 'default';
  if (keyword === undefined || !CURSOR_KEYWORDS.has(keyword)) {
    throw new RangeError(`cursor fallback ${JSON.stringify(fallback)} is not a cursor value`);
  }
  // Closed, or a comment the fallback leaves open swallows whatever is written after the cursor value.
  return closeCssComment(fallback);
}

/**
 * Index of the quantization step an angle falls in, in `[0, CURSOR_ANGLE_STEPS)`.
 *
 * Exported because the bake cache keys on this rather than on the raw angle:
 * the hover pump feeds a continuously varying selection rotation, and two
 * angles in the same step must be one cache entry, not two.
 */
export function quantizeCursorAngle(angle: number): number {
  if (!Number.isFinite(angle)) return 0;
  // Within a turn first, or an angle near the double range overflows on the way to its step.
  const i = Math.round(((angle % (Math.PI * 2)) / (Math.PI * 2)) * CURSOR_ANGLE_STEPS);
  return wrapPositive(i, CURSOR_ANGLE_STEPS);
}

const turnable = createPart(rotationFitsInBox);

/** The step `angle` turns `glyph` by. Throws a `RangeError` for a turn that would carry part of the glyph's paint out
 *  of its box, where a baked image clips it. */
export function rotationStep(glyph: CursorGlyph, angle: number | undefined): number {
  const step = quantizeCursorAngle(angle ?? 0);
  if (step === 0) return 0;
  if (!turnable(glyph)) throw new RangeError(`a cursor glyph that does not fit its box at every rotation cannot be turned by ${angle}`);
  return step;
}

/** The angle the painted tier turns `glyph` by: `angle`, or 0 for a glyph that cannot turn, as its baked image is
 *  drawn upright for an angle inside the first step. Throws as {@link rotationStep} does. */
export function paintAngleFor(glyph: CursorGlyph, angle: number): number {
  return rotationStep(glyph, angle) === 0 && !turnable(glyph) ? 0 : angle;
}

/** Characters XML 1.0 forbids, the form feed aside. With `u`, a surrogate matches only when it is unpaired. */
const NOT_XML = /[\0-\x08\x0b\x0e-\x1f\ud800-\udfff\ufffe\uffff]/u;

/** A value as a double-quoted XML attribute's text. A form feed, whitespace in path data and in a CSS color alike, is
 *  written as a space; any other character XML forbids throws a `RangeError`, as the image could not be read. */
const attr = (v: string | number): string => {
  const text = String(v).replace(/\f/g, ' ');
  const bad = NOT_XML.exec(text);
  if (bad) {
    const code = bad[0].codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0');
    throw new RangeError(`a cursor glyph holds U+${code}, which an SVG image cannot: ${JSON.stringify(text)}`);
  }
  return text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
};

/** One paint op as an SVG element. */
function renderOp(op: CursorPaintOp): string {
  const fill = op.fill === undefined ? 'none' : op.fill;
  const stroke = op.stroke
    ? ` stroke="${attr(op.stroke.color)}" stroke-width="${attr(op.stroke.width)}"` +
      ` stroke-linecap="round" stroke-linejoin="round"`
    : '';
  return `<path d="${attr(op.d)}" fill="${attr(fill)}"${stroke}/>`;
}

/** What a baked image holds, in CSS px but for `angle`. */
export interface BakeFrame {
  /** The quantized turn, in radians. */
  readonly angle: number;
  /** Whole pixels added on every side of the glyph's box. */
  readonly pad: number;
  /** The image's side, padding included. */
  readonly imageSize: number;
  /** The turned hotspot within the image, unrounded. */
  readonly hotspot: readonly [number, number];
  /** The stroke scale that holds a measuring glyph at chrome weight; undefined for any other glyph. */
  readonly lineWidthScale: number | undefined;
}

/** An overflow this small, in px, is rounding and earns no pixel of padding. */
const PAD_EPSILON = 1e-6;

/** The image a glyph bakes into at `size` CSS px and a rotation step: its box, padded by whole pixels to hold all its
 *  paint at the line scale it is drawn at, and the pixel its turned hotspot names. */
export function bakeFrame(glyph: CursorGlyph, size: number, step: number): BakeFrame {
  const angle = (step / CURSOR_ANGLE_STEPS) * Math.PI * 2;
  const zoom = size / glyph.box;
  const lineWidthScale = glyph.radius === undefined ? undefined : chromeLineWidthScale(glyph, size);
  // The hotspot travels with the glyph. Left behind, a rotated arrow would
  // point from its tail.
  const c = glyph.box / 2;
  const dx = glyph.hotspot[0] - c;
  const dy = glyph.hotspot[1] - c;
  const hotspot = [
    (c + Math.cos(angle) * dx - Math.sin(angle) * dy) * zoom,
    (c + Math.sin(angle) * dx + Math.cos(angle) * dy) * zoom,
  ] as const;
  // Every paint, at the line scale drawn; an overflow inside the fit guards' slack is none, at any zoom.
  const overflow = cursorOverflow(glyph, lineWidthScale ?? 1, angle);
  let px = overflow > FIT_EPSILON ? Math.ceil(overflow * zoom - PAD_EPSILON) : 0;
  // The hotspot's pixel, numbered 0 to the width less one: a pad of at least -h, and more than h less the size. The
  // slack never passes the fit guards' once scaled, or a tiny image pads a hotspot well inside it. One more than half
  // a pixel past the last pixel rounds beyond it, and is padded too.
  const slack = Math.min(PAD_EPSILON, FIT_EPSILON * zoom);
  const last = Math.ceil(size) - 1;
  for (const h of hotspot) {
    px = Math.max(px, Math.ceil(-h - slack), Math.floor(h - size + slack) + 1, Math.ceil(h - last - 0.5 - slack));
  }
  // At a size near the smallest double, a pixel is past the double range in glyph units.
  const pad = px > 0 && Number.isFinite(px / zoom) ? px : 0;
  return {
    angle,
    pad,
    imageSize: size + 2 * pad,
    hotspot: [pad + hotspot[0], pad + hotspot[1]],
    lineWidthScale,
  };
}

/**
 * Render a glyph to a CSS cursor value.
 *
 * Ships SVG rather than a bitmap because Chrome rasterizes an SVG data-URI
 * cursor at device scale — it is already crisp on a retina display, so there
 * is no PNG pipeline and no `image-set()` here. See the spec. Throws for a path outside the authored dialect, absolute
 * `M`, `L`, circular `A` and `Z`.
 */
export function bakeCursor(glyph: CursorGlyph, opts: BakeOptions = {}): string {
  const size = bakeSize(opts.size);
  // An upright bake measures nothing, and SVG would cut a malformed path short without a word.
  for (const p of glyphPaths(glyph)) readCursorPath(p.d);
  const step = rotationStep(glyph, opts.angle);
  const { pad, imageSize, hotspot, lineWidthScale } = bakeFrame(glyph, size, step);
  refuseOverCap(imageSize);
  // Halos first, then ink; within each pass, source order is z-order. The
  // pass structure is `paint.ts`'s, so the painted tier draws the same glyph
  // rather than a second drawing that resembles it.
  const paths = cursorPaintOps(glyph, lineWidthScale === undefined ? {} : { lineWidthScale }).map(renderOp).join('');

  const c = glyph.box / 2;
  // A whole-glyph transform rather than rotated path data: the same record
  // has to reach `paint.ts` unrotated, and a `d` string is not re-authorable.
  const body = step === 0
    ? paths
    : `<g transform="rotate(${(step * 360) / CURSOR_ANGLE_STEPS} ${c} ${c})">${paths}</g>`;
  const inset = pad === 0 ? 0 : pad / (size / glyph.box);
  const viewSize = glyph.box + 2 * inset;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${imageSize}" height="${imageSize}"` +
    ` viewBox="${-inset} ${-inset} ${viewSize} ${viewSize}">${body}</svg>`;
  // Held to the image's pixels, 0 to its width less one: rounding can carry a hotspot past the last.
  const pixel = (v: number): number => Math.min(Math.max(0, Math.round(v)), Math.max(0, Math.ceil(imageSize) - 1));
  const uri = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  return `url("${uri}") ${pixel(hotspot[0])} ${pixel(hotspot[1])}, ${bakeFallback(opts.fallback)}`;
}
