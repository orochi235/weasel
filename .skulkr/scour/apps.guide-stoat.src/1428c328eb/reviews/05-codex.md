## A stale deployment leaves the selected chapter stuck on its error screen
- where: apps/guide-stoat/src/main.tsx:23 (App lazy loader)
- scenario: A cached Stoat entry requests a chapter chunk removed by a deployment. The boundary displays an error and the lazy component caches the rejection. The shared stale-chunk recovery used by the site and Forge would retry with the current entry while preserving the selected chapter, including in an embedded frame.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/main.tsx
- size: line
- cause: stale-chunk recovery is never registered
- confidence: sure

## A figure can pass the glyph check with no embedded font
- where: apps/guide-stoat/src/figure/renderFigure.ts:50 (renderFigure)
- scenario: The atlas loads but the TTF request fails during export. The SVG exporter reports the font failure and leaves live text when outlines are unavailable. An ordinary ASCII label still passes the atlas coverage check, so the guide script writes an SVG whose text depends on viewer fonts. The figure should fail before the script writes it.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/figure/main.ts
- size: function
- cause: the required outline resource is treated as an optional export diagnostic
- confidence: sure

## Narrow nonbreaking spaces bypass figure glyph validation
- where: apps/guide-stoat/src/figure/figureGlyphs.ts:11 (assertGlyphsCovered)
- scenario: A French Mermaid label containing a narrow nonbreaking space before punctuation, such as “Prêt ?”, exports U+202F. The bundled atlas lacks that code point, but the whitespace shortcut prevents the validator from checking it. The figure should flag the character because its width affects the label's layout.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/figure/figureGlyphs.ts
- size: line
- cause: the whitespace exemption includes visible spacing characters
- confidence: sure

## Files read

apps/guide-stoat/src/StepBoundary.tsx
apps/guide-stoat/src/figure/figureGlyphs.ts
apps/guide-stoat/src/figure/main.ts
apps/guide-stoat/src/figure/renderFigure.ts
apps/guide-stoat/src/icons.gen.ts
apps/guide-stoat/src/icons.table.ts
apps/guide-stoat/src/main.tsx
apps/guide-stoat/src/page.css

<!-- done: 3 findings, files read: 8 -->
