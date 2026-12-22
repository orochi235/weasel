## The chapter picker is clipped on narrow windows
- where: apps/guide-stoat/src/page.css:18 (.stoat-steps)
- scenario: Open the standalone Stoat page in a 280 CSS pixel viewport. The picker wrapper occupies 280 pixels plus horizontal padding, and the root hides horizontal overflow. The right end of the Select, including its indicator, can be clipped. The picker should fit within the viewport.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed content width excludes padding
- confidence: sure

## A rejected chapter import removes the picker along with the chapter
- where: apps/guide-stoat/src/main.tsx:32 (StepPicker)
- scenario: Open the standalone page and select chapter 47 while its lazy chunk is unavailable, for example after a deployment removes a chunk still referenced by cached entry code. The rejected import is thrown by React.lazy. Suspense only handles the pending import, so the error reaches the root and removes the picker. The chapter should show a load error while the picker remains usable.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: no error boundary around the lazy chapter
- confidence: sure

## Figures with common non-Latin labels depend on the viewer's fonts
- where: apps/guide-stoat/src/figure/main.ts:15 (figure font setup)
- scenario: Put a label such as 保存 in a Mermaid flowchart figure. The figure page registers only the bundled Inter subset, whose coverage ends at U+00FF. The selectable SVG can embed that file but it contains neither character, so the viewer must supply the glyphs. A viewer without a CJK fallback shows missing-glyph boxes even though the figure exports with an embedded font.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/figure/renderFigure.ts, assets/fonts
- size: design
- cause: sole embedded font covers Latin-1 only
- confidence: sure

## Files read

apps/guide-stoat/src/figure/main.ts
apps/guide-stoat/src/figure/renderFigure.ts
apps/guide-stoat/src/icons.gen.ts
apps/guide-stoat/src/icons.table.ts
apps/guide-stoat/src/main.tsx
apps/guide-stoat/src/page.css

<!-- done: 3 findings, files read: 6 -->
