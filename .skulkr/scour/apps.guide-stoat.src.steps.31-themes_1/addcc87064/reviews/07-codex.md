## Escape leaves a stencil pointer session alive after unmount
- where: apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:112 (StencilPalette)
- scenario: Begin a stencil drag, press Escape while holding the pointer, then unmount the palette before releasing it. The carry is already removed from the cleanup set and the replacement session keeps its document and window listeners. On release it can still install a window-wide click suppressor after the palette is gone. Unmount should cancel both sessions.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: untracked release-wait session
- confidence: sure

## A secondary stencil drag can swallow a primary tap
- where: apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:105 (StencilPalette)
- scenario: Hold one finger still on Note and drag a second finger from Risk. Release the second finger first on a touch browser that generates a click only for the primary contact, then release Note within 500 ms. The Risk release armed a window-wide listener with no pointer or target check, so it swallows Note's click even though Note never moved. Suppression should match the pointer and source of the completed carry.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/pointerSession/swallowClick.ts
- size: function
- cause: click suppression shared across pointers
- confidence: likely

## Holding Space inserts a stream of stencils
- where: apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:73 (StencilPalette)
- scenario: Tab to Note and hold Space through the keyboard's repeat delay. Each repeated keydown produces an activate result from rowKey and calls ingest, so a single held press stacks boxes and adds multiple undo entries. A stencil activation should insert once per press.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: activation accepts repeated keydown
- confidence: sure

## The horizontal stencil grid exposes its cells as vertical neighbors
- where: apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:121 (StencilPalette)
- scenario: Inspect Stencils with a screen reader that reports grid coordinates. Note, Step, and Risk each have their own row, so they are exposed as three rows in one column. Their visual order and Left/Right focus movement instead place them in one row across three columns. A screen-reader user following the announced neighboring rows cannot move between them with Up/Down.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: grid row structure disagrees with keyboard axis
- confidence: sure

## The sidebar falls outside the guide frame at widths where the canvas fits
- where: apps/guide-stoat/src/steps/31-themes/Stoat.css:78 (.stoat-body)
- scenario: Open chapter 31 in a 700 px guide frame, or narrow the chapter window to that width. The 560 px canvas and the sidebar's minimum 240 px of content are forced onto one flex row. Even the minimum sidebar width pushes inspection and history controls outside the initial viewport, requiring horizontal scrolling between the workspace and the panels. Chapter 30 stacks the panels at these widths.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/31-themes/Stoat.tsx, apps/guide-stoat/src/steps/31-themes/Panels.tsx
- size: design
- cause: missing narrow layout
- confidence: sure

## Files read

apps/guide-stoat/src/steps/31-themes/ActionButton.tsx
apps/guide-stoat/src/steps/31-themes/BoxInsert.tsx
apps/guide-stoat/src/steps/31-themes/CommandDialogs.tsx
apps/guide-stoat/src/steps/31-themes/Panels.tsx
apps/guide-stoat/src/steps/31-themes/Preferences.tsx
apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx
apps/guide-stoat/src/steps/31-themes/Stoat.css
apps/guide-stoat/src/steps/31-themes/Stoat.fixture.tsx

<!-- done: 5 findings, files read: 8 -->
