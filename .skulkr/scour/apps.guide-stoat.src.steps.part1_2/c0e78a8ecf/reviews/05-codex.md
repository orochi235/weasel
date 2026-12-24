## Recolor makes the Start color slider report blue for a gradient
- where: apps/guide-stoat/src/steps/07-history/Stoat.tsx:140 (StoatEditor)
- scenario: Press Recolor on the opening scene. Start receives Done's orange gradient. The slider exposes the first palette color, #9ecae1, as Start's current color. It should indicate that the current fill is outside the palette.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/08-selection/Stoat.tsx
- size: function
- cause: unknown fill mapped to first palette value
- confidence: sure

## Widening the sidebar pushes its contents beyond the viewport
- where: apps/guide-stoat/src/steps/07-history/Stoat.css:15 (.stoat-stage)
- scenario: Open the guide in a viewport around 900 CSS pixels wide and drag the panel seam left to widen the sidebar. The 560px canvas and up-to-480px sidebar both refuse to shrink, so once the auto margin is exhausted the sidebar extends to the right past the available width. The panels and their controls should remain reachable as the sidebar is resized.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/08-selection/Stoat.css
- size: design
- cause: fixed-width canvas and independently bounded sidebar
- confidence: sure

## Canceling a color drag can replace a gradient with solid blue
- where: apps/guide-stoat/src/steps/07-history/Stoat.tsx:141 (StoatEditor)
- scenario: Press Recolor so Start gets the opening gradient, then drag its color thumb and cancel the gesture. The Slider edit protocol rolls back by sending the starting thumb value to onInput, but that value is the blue palette index. Cancel should restore the gradient that preceded the gesture.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/08-selection/Stoat.tsx
- size: function
- cause: rollback uses a lossy palette projection
- confidence: sure

## Grouping makes Delete box remove an older box and leaves the next Add box overlapping
- where: apps/guide-stoat/src/steps/08-selection/Stoat.tsx:138 (StoatEditor)
- scenario: Add three boxes, group Box 1 and Box 3, then press Delete box twice. Grouping places the new group at Box 3's end of the paint order, so the deletions remove Box 3 then Box 1. Box 2 survives in the second slot. Add box then uses the surviving count of one and puts another Box 2 at the same position. Delete should track insertion order, and Add should choose a vacant slot.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/08-selection/edits.ts
- size: function
- cause: paint order and surviving count stand in for insertion order and slot occupancy
- confidence: sure

## Files read
apps/guide-stoat/src/steps/06-ops/edits.ts
apps/guide-stoat/src/steps/07-history/HistoryPanel.tsx
apps/guide-stoat/src/steps/07-history/PageCaption.tsx
apps/guide-stoat/src/steps/07-history/Stoat.css
apps/guide-stoat/src/steps/07-history/Stoat.tsx
apps/guide-stoat/src/steps/07-history/TreePanel.tsx
apps/guide-stoat/src/steps/07-history/drawBox.ts
apps/guide-stoat/src/steps/07-history/edits.ts
apps/guide-stoat/src/steps/08-selection/HistoryPanel.tsx
apps/guide-stoat/src/steps/08-selection/PageCaption.tsx
apps/guide-stoat/src/steps/08-selection/SelectionList.tsx
apps/guide-stoat/src/steps/08-selection/Stoat.css
apps/guide-stoat/src/steps/08-selection/Stoat.tsx
apps/guide-stoat/src/steps/08-selection/TreePanel.tsx
<!-- done: 4 findings, files read: 14 -->
