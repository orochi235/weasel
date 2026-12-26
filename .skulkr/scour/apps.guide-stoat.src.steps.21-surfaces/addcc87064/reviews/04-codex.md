## Editing the last draw can move a box into a different group
- where: apps/guide-stoat/src/steps/21-surfaces/BoxInsert.tsx:39 (BoxInsert)
- scenario: Draw a box at the root, then enter an existing group and edit the last draw's label. Entering a group changes the edit scope without a history entry. The insert replay supplies the original parent (explicitly null for a root box), but BoxInsert resolves the live scope and inserts the replacement in the entered group. The label edit should keep the original parent.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: insert replay's pinned parent is ignored
- confidence: sure

## Holding Shift leaves the connection preview unconstrained
- where: apps/guide-stoat/src/steps/21-surfaces/connect.ts:64 (connectAction)
- scenario: Select Start, drag its connection handle through an angle between the expected direction increments, and hold Shift. The line keeps following the free pointer and can link a box off the constrained direction. The snap session receives the modifier but its request supplies no constraint, so the resolver leaves the full plane available.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: connect snap request omits the point constraint
- confidence: sure

## The stacked sidebar can still exceed the available width
- where: apps/guide-stoat/src/steps/21-surfaces/Stoat.tsx:291 (StoatEditor)
- scenario: Open the example in a frame with 220 CSS pixels of usable body width. The sidebar stacks at 100% width, but its overview canvas still takes 240 pixels before the sidebar border and scrollbar gutter. The overview requires horizontal scrolling and its right edge is initially out of sight. It should fit the stacked sidebar's available width with a view fitted to that size.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/21-surfaces/Stoat.css
- size: function
- cause: fixed overview size is applied in the stacked layout
- confidence: sure

## The opening camera fit can use the canvas width before the sidebar stacks
- where: apps/guide-stoat/src/steps/21-surfaces/Stoat.tsx:190 (StoatEditor)
- scenario: Open with a roughly 410 px body on a browser with a classic 15 px scrollbar gutter. Before the sidebar chrome is measured, the 240 px overview appears to fit beside the canvas and the canvas is about 160 px wide. Measuring the border and gutter makes that same body stack, widening the canvas to about 410 px. The opening fit can already have marked the element fitted at its narrower size, leaving the page small and framed for the old width until Fit page is used.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/18-picking/commands.ts
- size: function
- cause: the one-shot fit runs without waiting for the sidebar measurement
- confidence: likely

## The last-operation panel can cover the Arrange key hints
- where: apps/guide-stoat/src/steps/21-surfaces/Stoat.css:171 (.stoat-last-operation)
- scenario: In a layout with a 200 px wide main canvas, draw a box, then press A to open Arrange while the Draw box panel remains visible. The panel uses almost the entire canvas width and starts at the bottom, where the key hints also start. Its background covers the key hints. The hints and panel need room to remain readable together.
- evidence: read
- severity: low
- fix:
- size: function
- cause: two bottom overlays are positioned independently
- confidence: sure

## Files read

apps/guide-stoat/src/steps/21-surfaces/BoxInsert.tsx
apps/guide-stoat/src/steps/21-surfaces/Preferences.tsx
apps/guide-stoat/src/steps/21-surfaces/Stoat.css
apps/guide-stoat/src/steps/21-surfaces/Stoat.tsx
apps/guide-stoat/src/steps/21-surfaces/centers.ts
apps/guide-stoat/src/steps/21-surfaces/connect.ts
apps/guide-stoat/src/steps/21-surfaces/menus.ts
apps/guide-stoat/src/steps/21-surfaces/prefs.ts
apps/guide-stoat/src/steps/21-surfaces/preset.ts
apps/guide-stoat/src/steps/21-surfaces/properties.ts
apps/guide-stoat/src/steps/21-surfaces/rulers.ts
apps/guide-stoat/src/steps/21-surfaces/sideFit.ts
apps/guide-stoat/src/steps/21-surfaces/tools.ts
<!-- done: 5 findings, files read: 13 -->
