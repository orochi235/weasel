# Found during scour fix 1795 (pdf.fonts), outside its area

## A text command's skipped glyphs are replayed in a later composite's backdrop
When a text command draws some glyphs and skips others (a color glyph with no outline and no `rasterize` hook goes to `skipNoOutline` in `packages/pdf/src/textOps.ts` ~line 160), the skip is reported, but a later composite (a blend or group that reads its backdrop, `packages/pdf/src/replay.ts`, `groupOps.ts`) replays the whole earlier text command into the backdrop, glyphs skipped in the page included. The backdrop then shows glyphs the page itself does not, so the blended result differs from what the PDF draws beneath it. Expected: the replayed backdrop draws exactly what the page drew; skipped glyphs stay skipped there too.

## Color glyphs are skipped even when a raster hook exists
In `packages/pdf/src/textOps.ts` (~lines 130-165), a glyph the PDF face cannot embed goes to `outlineCommand`; a color glyph (COLR/CBDT/sbix bitmap) is dropped before reaching the `else if (ctx.opts.rasterize)` branch, so with a `rasterize` hook supplied it is still skipped rather than rasterized as the hook promises for "only the renderer draws" content (doc at line 105). Expected: a color glyph with a raster hook present is drawn through `opts.rasterize` like any other renderer-only glyph, and reported as rastered, not skipped.
