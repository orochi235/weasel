## A failed chapter import leaves the Stoat page blank
- where: apps/guide-stoat/src/main.tsx:32 (StepPicker)
- scenario: Open a chapter while its lazy-loaded chunk fails to download. React.lazy propagates the rejection to the root because Suspense only handles the pending promise. The chapter picker disappears with the failed chapter, so the reader gets neither a failure message nor a way to select another chapter from the page.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing error boundary around the lazy chapter
- confidence: sure

## The chapter picker is clipped in a narrow viewport
- where: apps/guide-stoat/src/page.css:18 (.stoat-steps)
- scenario: View the standalone chapter picker at a CSS viewport width of 280 px, such as a zoomed browser or narrow split-view pane. The 280 px width plus horizontal padding exceeds the viewport, cutting off the right edge of the full-width select. The outer overflow rule prevents scrolling the picker into view. The picker should fit the available width.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed content width inside a clipped root
- confidence: sure

## Files read

apps/guide-stoat/src/figure/main.ts
apps/guide-stoat/src/figure/renderFigure.ts
apps/guide-stoat/src/icons.gen.ts
apps/guide-stoat/src/icons.table.ts
apps/guide-stoat/src/main.tsx
apps/guide-stoat/src/page.css

<!-- done: 2 findings, files read: 6 -->
