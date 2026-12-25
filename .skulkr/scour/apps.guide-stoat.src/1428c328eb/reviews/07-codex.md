## A figure build can succeed without embedding the font it measured with
- where: apps/guide-stoat/src/figure/renderFigure.ts:50 (renderFigure)
- scenario: The Inter atlas loads, but the separate inter.ttf request fails. An ordinary Mermaid figure labeled "Save" still passes the atlas coverage check. SVG export falls back to live text with a diagnostic, and the guide build writes and caches the resulting figure. The figure should fail the build instead of depending on the reader's local fonts.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/figure/main.ts
- size: function
- cause: The readiness promise covers only the atlas, and export font-loss diagnostics are treated as advisory.
- confidence: sure

## The glyph guard accepts narrow no-break spaces absent from the measurement atlas
- where: apps/guide-stoat/src/figure/figureGlyphs.ts:11 (assertGlyphsCovered)
- scenario: A Mermaid label uses French typography, such as "Attention !" with U+202F before the exclamation point. The bundled Inter atlas has no U+202F entry, but the whitespace shortcut passes it without calling the coverage predicate. The guard should flag this printable spacing character because its advance affects the label's layout.
- evidence: read
- severity: low
- fix:
- size: line
- cause: The whitespace exemption treats characters with typographic advance like XML formatting whitespace.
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

<!-- done: 2 findings, files read: 8 -->
