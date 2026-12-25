## A failed figure font download still publishes a figure that depends on local fonts
- where: apps/guide-stoat/src/figure/renderFigure.ts:50 (renderFigure)
- scenario: The Inter atlas loads but the separate inter.ttf request fails during SVG export. The exporter reports the failed outline load and still writes live text. The atlas coverage check passes for the guide's English flowchart and the figure script writes and caches that SVG. Figure generation should fail before publishing when it cannot embed the face used to measure the figure.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: font export failures are treated as advisory
- confidence: sure

## A stale chapter chunk leaves an embedded chapter stuck on its error screen
- where: apps/guide-stoat/src/main.tsx:23 (App)
- scenario: A reader opens a guide chapter across a deployment that removes the chunk named by the iframe's cached entry module. Vite reports the failed import and React caches the rejection. The embed has no picker, and Stoat has not installed the shared one-shot reload handler that other app entries use to recover a current entry and chunk.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: stale chunk recovery is missing from the app entry
- confidence: sure

## Figure validation skips typographic spaces outside the embedded face
- where: apps/guide-stoat/src/figure/figureGlyphs.ts:11 (assertGlyphsCovered)
- scenario: A French Mermaid label such as « Bonjour ! » uses U+202F narrow no-break spaces. The registered Inter subset covers U+0020–00FF, but the whitespace shortcut skips U+202F even when the atlas says it is absent. The figure passes the self-contained glyph check while its serialized text still needs fallback for that spacing character.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the whitespace exemption includes typographic spacing characters
- confidence: sure

## Chapter error text fails normal-size contrast against the app surface
- where: apps/guide-stoat/src/page.css:32 (.stoat-step-error)
- scenario: A reader hits a chapter load error under the default dark theme or the light theme. The small message and diagnostic inherit #d94a3f against #181a1e or #f5f5f6, respectively. Both pairs are below 4.5:1, so the error message fails the contrast target for normal-size text.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the status color is applied to all error text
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

<!-- done: 4 findings, files read: 8 -->
