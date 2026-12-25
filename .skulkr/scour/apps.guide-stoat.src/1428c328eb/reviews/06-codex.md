## An open Stoat tab cannot recover a stale chapter chunk automatically
- where: apps/guide-stoat/src/main.tsx:23 (App lazy loader)
- scenario: A tab stays open across a deploy that removes its pending chapter JS or CSS. When the import fails, Stoat displays an error and leaves an embedded reader with no recovery control. The shared stale-chunk handler used by the other apps can reload the frame once to fetch the current chapter assets.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing stale-chunk retry registration
- confidence: sure

## Figure export can succeed with the viewer's font in place of Inter
- where: apps/guide-stoat/src/figure/renderFigure.ts:50 (renderFigure)
- scenario: The Inter atlas loads, but the separate TTF request fails or the file is unusable. The SVG exporter falls back to live text with diagnostics. An ordinary ASCII label passes the atlas coverage check, so the guide script writes and caches an SVG whose text depends on the reader's installed fonts. Figure generation should fail so the asset can be regenerated with the embedded face.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: atlas coverage accepted as proof of font embedding
- confidence: sure

## Figure glyph validation skips unsupported typographic spaces
- where: apps/guide-stoat/src/figure/figureGlyphs.ts:11 (assertGlyphsCovered)
- scenario: A Mermaid label uses French punctuation spacing, such as `Bonjour !` with U+202F before the exclamation point. The narrow no-break space is outside the bundled Inter subset, but the whitespace exemption admits it without checking coverage. The check should reject a significant spacing character the exported font cannot supply.
- evidence: read
- severity: low
- fix:
- size: line
- cause: whitespace exemption includes typographic spaces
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
