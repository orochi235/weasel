import { bakeFallback, bakeFrame, paintAngleFor, quantizeCursorAngle } from './bake';
import { worldCursorPx } from './paint';
import { cursorFor, cursorGlyph } from './registry';
import type { CursorGlyphSelection } from './glyphs';
import { CURSOR_MAX_CSS_PX } from './types';

/**
 * What a tool, action or affordance declares as its cursor.
 *
 * A bare string is a CSS cursor value and passes through untouched, so every
 * declaration written before this type existed keeps working.
 */
export type CursorSpec = string | CursorGlyphSpec;

/** How large a cursor glyph draws: a fixed CSS size, or a world radius that scales with zoom. */
export type CursorSizing =
  | {
      /** Rendered size in CSS px. Defaults to 24 for a nonpositive or nonfinite value. Infinity throws. */
      readonly size?: number;
      readonly worldRadius?: undefined;
    }
  | {
      readonly size?: undefined;
      /** World radius, scaled by zoom. A finite positive radius forces painting and takes precedence over
       *  an untyped caller's fixed size. Infinity and a radius whose drawn size overflows throw. */
      readonly worldRadius: number;
    };

/** The glyph form of a {@link CursorSpec}. */
export type CursorGlyphSpec = CursorGlyphSelection & CursorSizing & {
  /** Clockwise rotation in radians, quantized to 22.5° at bake. Only a glyph that fits its box at every rotation, as
   *  `resize` and `rotate` do, takes one. */
  readonly angle?: number;
  /** Keyword drawn if the browser rejects the image. Default 'default', also for a blank one. */
  readonly fallback?: string;
};

/**
 * Which tier a spec reaches the screen through.
 *
 * Tools never choose this — they declare what they want and the resolver
 * picks, so a brush cursor stays a brush cursor across the radius where it
 * stops being expressible as a CSS cursor at all.
 */
export type ResolvedCursor =
  | { readonly kind: 'css'; readonly css: string }
  | (CursorGlyphSelection & CursorSizing & {
      readonly kind: 'painted';
      readonly angle: number;
      /** The CSS cursor shown where no painted layer draws it. Default 'default'. */
      readonly fallback?: string;
    });

/** `n` when it is a finite positive number; a size that is not draws at the default instead of not at all. */
const positive = (n: number | undefined): number | undefined =>
  n !== undefined && Number.isFinite(n) && n > 0 ? n : undefined;

/**
 * Resolve a spec to the tier that can actually draw it.
 *
 * Escalates to painted when the glyph is sized in world units, or when its
 * image, the padding its halo and hotspot need included, is past {@link CURSOR_MAX_CSS_PX} — above which the browser drops
 * the image and silently falls back to the keyword. Throws, on every tier, for an infinite size or world radius, for a world radius whose drawn size overflows, for a
 * glyph the set lacks, for a mark
 * on a glyph with no slot, for a fallback no cursor value holds, and for an angle that would turn part of the glyph out
 * of its box.
 */
export function resolveCursor(spec: CursorSpec): ResolvedCursor {
  if (typeof spec === 'string') return { kind: 'css', css: spec };
  const { glyph, mark, fallback } = spec;
  if (spec.size === Infinity || spec.worldRadius === Infinity) {
    throw new RangeError(`cursor ${spec.size === Infinity ? 'size' : 'world radius'} Infinity cannot be drawn`);
  }
  const size = positive(spec.size);
  const worldRadius = positive(spec.worldRadius);
  const selection: CursorGlyphSelection = mark === undefined ? { glyph } : { glyph: spec.glyph, mark };
  const named = mark === undefined ? cursorGlyph(glyph) : cursorGlyph(spec.glyph, { mark });
  if (worldRadius !== undefined && !Number.isFinite(worldCursorPx(named, worldRadius, 1))) {
    throw new RangeError(`cursor world radius ${worldRadius} overflows when drawn`);
  }
  // Thrown here on every tier, or a painted spec fails only later, in the painter's draw.
  const angle = paintAngleFor(
    named,
    spec.angle !== undefined && Number.isFinite(spec.angle) ? spec.angle : 0,
  );
  const fallbackCss = bakeFallback(fallback);
  if (worldRadius !== undefined) {
    return { kind: 'painted', ...selection, angle, worldRadius, fallback: fallbackCss };
  }
  const drawn = size ?? 24;
  if (drawn > CURSOR_MAX_CSS_PX || bakeFrame(named, drawn, quantizeCursorAngle(angle)).imageSize > CURSOR_MAX_CSS_PX) {
    return { kind: 'painted', ...selection, angle, size: drawn, fallback: fallbackCss };
  }
  const options = { ...(size === undefined ? {} : { size }), fallback: fallbackCss, angle };
  return {
    kind: 'css',
    css: mark === undefined ? cursorFor(glyph, options) : cursorFor(spec.glyph, { ...options, mark }),
  };
}

/**
 * A {@link CursorSpec} as a CSS cursor value.
 *
 * Every consumer of a widened cursor field calls this, so a declaration never
 * has to know which form it holds. A painted cursor answers `'none'` — the
 * native cursor gets out of the way and the painted-tier layer draws it. A
 * caller that writes that string without the layer installed leaves the user
 * with no cursor, so reach for {@link resolveCursor} if you need to know.
 */
export function cursorCss(spec: CursorSpec | undefined): string | undefined {
  if (spec === undefined) return undefined;
  const r = resolveCursor(spec);
  return r.kind === 'css' ? r.css : 'none';
}
