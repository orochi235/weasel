## Canceling a stencil carry leaves a pointer session behind when the palette unmounts
- where: apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:112 (StencilPalette)
- scenario: In the mounted StencilPalette harness, press a stencil, move, press Escape, and unmount before pointerup. Escape removes the carry from the tracked set and opens a second session. Unmount only cancels the tracked carries, so the second session retains the detached row and keeps document and window listeners until a later pointer event or blur. It can still arm a click guard after the palette is gone.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx
- size: function
- cause: the Escape release session is outside the palette's cleanup
- confidence: sure

## A stencil carry can swallow another pointer's tap
- where: apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:105 (StencilPalette)
- scenario: On a touchscreen, hold Note with the first finger and drag Risk with a second finger. Release Risk, then release Note without moving it. If the secondary touch raises no click, the window-wide guard stays armed and consumes the Note tap's click because its pointerdown already happened. The Note tap should still add its own stencil.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx
- size: function
- cause: click suppression does not identify the released pointer
- confidence: likely

## An unmatched key blocks the next valid stencil search
- where: apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:75 (onKeyDown)
- scenario: Focus Note, press X, then R within half a second. X finds no stencil and is passed through, but the palette stores it anyway. R searches for XR and leaves focus on Note instead of finding Risk. The unmatched key passed to the page should not start a palette search.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx
- size: line
- cause: the typeahead buffer updates before the miss is rejected
- confidence: sure

## Explicit no-paint insert styles produce default paint on boxes
- where: apps/guide-stoat/src/steps/32-editor/BoxInsert.tsx:48 (BoxInsert commit)
- scenario: A caller using the documented InsertStyle contract commits a box with style { fill: null, stroke: null }. Stoat paints both from preferences although the contract reserves null for no paint and omission for defaults.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/32-editor/BoxInsert.tsx
- size: line
- cause: nullish fallback conflates explicit null with omission
- confidence: sure

## Resizing the sidebar to its supported minimum clips the overview
- where: apps/guide-stoat/src/steps/32-editor/Stoat.css:72 (.stoat-side)
- scenario: Drag the panel seam to the supported 200px minimum. The 240px overview canvas keeps its fixed width and the sidebar scrolls horizontally, so roughly a fifth of the overview is outside the visible sidebar. A resize within the supported range should keep the overview visible.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/prefs.ts, apps/guide-stoat/src/steps/32-editor/Stoat.tsx
- size: function
- cause: the sidebar's minimum width is smaller than the fixed overview
- confidence: sure

## The stencil grid exposes different rows from the ones its arrow keys navigate
- where: apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:122 (StencilPalette)
- scenario: A screen reader sees Note, Step, and Risk as three rows of one column. Pressing Right from Note moves to Step in the next announced row, and Down cannot move there. The grid's announced coordinates should agree with the horizontal strip and its arrow navigation.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx, apps/guide-stoat/src/steps/32-editor/Stoat.css
- size: function
- cause: each horizontally adjacent cell gets its own ARIA row
- confidence: sure

## A short workspace lets the canvas overlap the bottom dock
- where: apps/guide-stoat/src/steps/32-editor/Stoat.css:103 (.stoat-main)
- scenario: Move a toolbar to the bottom dock, then shorten the browser window or iframe until the workspace is shorter than the tool palette, stencil strip, and 320px canvas together. The dock's middle track shrinks, but the stage cannot shrink and the main column has visible overflow. The canvas runs into the bottom toolbar's region. Both regions should stay usable when the workspace runs out of height.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/Stoat.css
- size: function
- cause: nonshrinking workspace content has no scroll boundary inside the dock
- confidence: sure

## Files read

apps/guide-stoat/src/steps/32-editor/BoxInsert.tsx
apps/guide-stoat/src/steps/32-editor/CommandDialogs.tsx
apps/guide-stoat/src/steps/32-editor/Panels.tsx
apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx
apps/guide-stoat/src/steps/32-editor/Stoat.css

<!-- done: 7 findings, files read: 5 -->
