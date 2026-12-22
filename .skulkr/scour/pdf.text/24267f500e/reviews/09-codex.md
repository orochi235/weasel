## PDF strokes lose constant screen width under nonuniform scaling
- where: packages/pdf/src/strokeOps.ts:120 (writeStroke)
- scenario: Export a group scaled 2× horizontally and 1× vertically containing horizontal and vertical edges with a 2 px stroke. Both the PDF native shaft and the outlined fallback use a scalar width in local space. Their widths differ on the page, whereas the renderer uses the screen metric to keep both at 2 px. Screen-sized marker insets on the shaft have the same metric loss.
- evidence: read
- severity: medium
- fix: packages/pdf/src/textSegment.ts
- size: function
- cause: resolved stroke spaces are passed to markers only
- confidence: sure

## Mixed raster and selectable text clips fallback glyph ink at its advance
- where: packages/pdf/src/textOps.ts:193 (writeText)
- scenario: Mix an embeddable run with an italic canvas-only run on one line and supply the raster hook. An italic final glyph that overhangs its advance is cropped at the end of the fallback run. Zero-advance marks can also produce an empty clip when they form a span alone. The renderer draws the ink outside those advance slots.
- evidence: read
- severity: medium
- fix: packages/pdf/src/groupOps.ts
- size: design
- cause: advance slots used as raster ink boundaries
- confidence: sure

## Raster fallback can inherit an unrelated run's language tag
- where: packages/pdf/src/textOps.ts:186 (writeText)
- scenario: With document language English, place a French embedded run before an English canvas-only run that rasterizes. The French marked-content span remains open across the English bitmap, making its language French in the content stream.
- evidence: read
- severity: low
- fix:
- size: function
- cause: language boundaries handled only for embedded segments
- confidence: sure

## Gradient-filled text loses an otherwise supported native stroke when outlines are unavailable
- where: packages/pdf/src/textSegment.ts:305 (writeSegment)
- scenario: Embed a font through a source that returns null from outline and draw a heading with gradient fill and a solid centered stroke. Its fill is clipped to the embedded glyphs, but its stroke is skipped by the outline lookup even though the same font and stroke work when the fill is solid.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: gradient branch always uses outline strokes
- confidence: sure

## A single missing outline can drop the entire synthetic-bold run's ink
- where: packages/pdf/src/textSegment.ts:295 (writeSegment)
- scenario: An embeddable regular font supplies no outline for a glyph in a translucent synthetic-bold heading. The PDF emits invisible selectable text and skips that glyph's paint entirely, although its embedded glyph could still render the underlying fill. If the source supplies no outlines, the whole heading vanishes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: synthetic bold bypasses the missing-outline fill fallback
- confidence: sure

## Native text strokes miss the synthetic italic shear on the ribbon
- where: packages/pdf/src/textSegment.ts:285 (writeSegment)
- scenario: Request italic in a family with a regular face only and apply a solid world-width stroke to the text. PDF strokes the already-sheared glyph at a uniform local width. The renderer strokes the upright glyph and shears the entire ribbon, so edges and joins differ, especially on thick outlined lettering.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: native stroke eligibility ignores synthetic italic
- confidence: sure

## The Ogham space mark is discarded despite having visible ink
- where: packages/pdf/src/textOps.ts:139 (writeText)
- scenario: Render U+1680 using a font that supplies its visible stroke. The exporter specifically excludes it from isSpace, but JavaScript's whitespace test then discards it before font lookup. The PDF should draw the mark through the same path as other visible glyphs.
- evidence: read
- severity: low
- fix:
- size: line
- cause: broad whitespace filter overrides the visible-space exception
- confidence: sure

## Native PDF stroking drops square-capped point subpaths
- where: packages/pdf/src/strokeOps.ts:87 (writeNative)
- scenario: Stroke M10 10 L10 10 with solid paint, width 6 and a square cap. The renderer's zero-length stroke test expects a 6-by-6 square. PDF's native stroke paints no square for a degenerate subpath with projecting square caps.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: native eligibility ignores degenerate subpaths
- confidence: sure

## Rasterizing a whole text command can paint a color glyph reported as omitted
- where: packages/pdf/src/textOps.ts:197 (writeText)
- scenario: Export one text command containing an emoji and text in a canvas-only font, with a renderer-backed raster hook. The emoji is reported as having no glyph to draw, but the canvas-only text triggers rasterization of the unchanged command and the renderer draws the emoji. The same emoji is omitted when the neighboring text embeds.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: whole-command fallback replays glyphs already excluded
- confidence: sure

## Language inference ignores visible runs drawn without embedded glyphs
- where: packages/pdf/src/writePdf.ts:144 (writePages)
- scenario: Omit options.lang and export an English embedded caption alongside a French outlined heading. Only the caption contributes to the language map, so the catalog declares English even though the runs do not share one language. A wholly outlined document with all runs tagged French also loses its inferable catalog language.
- evidence: read
- severity: low
- fix: packages/pdf/src/textOps.ts
- size: function
- cause: only embedded text segments contribute to catalog inference
- confidence: sure

## Files read

packages/pdf/src/strokeOps.ts
packages/pdf/src/testing/noFonts.ts
packages/pdf/src/textOps.ts
packages/pdf/src/textOutlines.ts
packages/pdf/src/textSegment.ts
packages/pdf/src/writePdf.ts

<!-- done: 10 findings, files read: 6 -->
