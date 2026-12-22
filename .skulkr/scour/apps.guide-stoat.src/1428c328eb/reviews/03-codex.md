## A failed chapter import removes the chapter picker
- where: apps/guide-stoat/src/main.tsx:32 (StepPicker)
- scenario: Open the standalone app and choose a chapter whose lazy chunk fails to download during an interrupted connection or a deployment. The lazy import rejects and Suspense cannot catch the error. With no error boundary around the chapter, React unmounts the entire root, including the picker. The failed chapter should show an error while the picker remains available to open another chapter.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: no error boundary around the lazy chapter
- confidence: sure

## The fixed-width chapter picker is clipped in narrow windows
- where: apps/guide-stoat/src/page.css:19 (.stoat-steps)
- scenario: Open Stoat without the embed flag in a 260 CSS pixel window, such as a narrow split view or a browser zoomed to 200%. The picker wrapper stays 280px wide before padding, and the Select fills its width. The hidden overflow on the root clips the control's right edge, including the disclosure affordance. The picker should fit the available width.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed width without a viewport cap
- confidence: sure

## Files read
apps/guide-stoat/src/figure/main.ts
apps/guide-stoat/src/figure/renderFigure.ts
apps/guide-stoat/src/icons.gen.ts
apps/guide-stoat/src/icons.table.ts
apps/guide-stoat/src/main.tsx
apps/guide-stoat/src/page.css
<!-- done: 2 findings, files read: 6 -->
