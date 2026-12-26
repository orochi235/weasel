export { bakeCursor, quantizeCursorAngle } from './bake';
export type { BakeOptions } from './bake';
export { CURSOR_BAKE_CACHE_LIMIT, cursorFor, cursorGlyph, cursorVariants } from './registry';
export type { CursorForOptions, CursorGlyphOptions, CursorVariant } from './registry';
export { markedGlyph, placeCursorPath } from './mark';
export { cursorCss, resolveCursor } from './resolve';
export { brushRing } from './brushRing';
export type { BrushRingUnit } from './brushRing';
export type { CursorSpec, CursorGlyphSpec, CursorSizing, ResolvedCursor } from './resolve';
export {
  chromeLineWidthScale,
  cursorPaintMatrix,
  cursorPaintOps,
  worldCursorPx,
} from './paint';
export type { CursorMatrix, CursorPaintOp, PaintOptions, PaintPlacement } from './paint';
export { GLYPHS, MARKS } from './glyphs';
export type { CursorGlyphName, CursorGlyphSelection, CursorMarkName, SlottedCursorGlyphName } from './glyphs';
export {
  CURSOR_ANGLE_STEPS,
  CURSOR_HALO,
  CURSOR_HALO_WIDTH,
  CURSOR_INK,
  CURSOR_MAX_CSS_PX,
} from './types';
export { haloFitsInBox, rotationFitsInBox } from './fit';
export type { CursorGlyph, CursorMark, CursorMarkSlot, CursorPath } from './types';

// Painted-cursor store — the slot a surface's painted cursor lives in, shared
// between whoever decides it and the layer that draws it.
export { createPaintedCursorState } from './paintedCursorState';
export type { PaintedCursor, PaintedCursorFrame, PaintedCursorState, PaintedOverride } from './paintedCursorState';
export { createCursorSink } from './cursorSink';
export type { CursorSink, CursorSinkTarget } from './cursorSink';
