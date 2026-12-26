## Replaying a box insert can put it in a different container
- where: apps/guide-stoat/src/steps/47-diagram/BoxInsert.tsx:44 (BoxInsert)
- scenario: Replay a box insert whose recorded ends name its original parent after entering another group. The override reads the currently entered group and ignores ends.parent, so replay can insert in the new group. The kit insert dep honors the recorded parent and refuses if that parent is gone.
- evidence: read
- severity: medium
- size: function
- cause: recorded insertion site discarded
- confidence: sure

## Stencil arrow navigation is reversed in right-to-left layouts
- where: apps/guide-stoat/src/steps/47-diagram/StencilPalette.tsx:70 (StencilPalette)
- scenario: In a right-to-left embedding, focus the middle stencil and press Left. The flex strip places the next stencil to the left, but rowKey receives no direction and moves to the previous stencil on the right.
- evidence: read
- severity: low
- size: line
- cause: row key handling defaults to left-to-right
- confidence: sure

## A straight box drag can insert an invisible box
- where: apps/guide-stoat/src/steps/47-diagram/BoxInsert.tsx:35 (BoxInsert)
- scenario: Use the Box tool and drag horizontally past the drag threshold with the start and end at the same world y. The insert action delegates the extent check to its dep. Stoat inserts and selects a zero-height box and records an undo entry, while the standard dep declines a rectangular drag with no area.
- evidence: read
- severity: medium
- size: function
- cause: box commit bypasses the insert extent check
- confidence: sure

## Auto layout tests lane overlap against an unrotated rectangle
- where: apps/guide-stoat/src/steps/47-diagram/autoLayout.ts:68 (autoLayout)
- scenario: Rotate the wide lane through 90 degrees, then lay out boxes where a destination falls inside the lane's painted vertical footprint but outside its original horizontal footprint. The lane's world pose retains rotation, but rectsOverlap reads only x, y, width, and height. Auto layout can accept a destination that covers the lane or refuse a destination that clears it.
- evidence: read
- severity: medium
- size: function
- cause: overlap test ignores the lane's world rotation
- confidence: sure

## The overview overflows the sidebar on narrow stacked layouts
- where: apps/guide-stoat/src/steps/47-diagram/Stoat.tsx:328 (StoatEditor)
- scenario: Embed Stoat in a 240-pixel-wide frame. The stacked sidebar is narrower than the frame after app padding, but the overview canvas still receives a fixed 240-pixel width. Its rightmost area requires horizontal scrolling inside the sidebar instead of fitting the available space.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/36-large/overview.ts
- size: function
- cause: overview fit uses fixed dimensions after the sidebar stacks
- confidence: sure

## A Style edit can outlive the selection it represents
- where: apps/guide-stoat/src/steps/47-diagram/StylePanel.tsx:24 (PaintRow)
- scenario: Begin dragging the Fill control for one box, then select a different box with a second pointer before releasing the first. Both selections keep the same PaintRow mounted. Its in-progress value remains visible for the newly selected box, but the paint action holds the original target ids, so releasing commits to the now-unselected box. The selection change should end the old control edit and show the new selection's fill.
- evidence: read
- severity: medium
- size: function
- cause: edit ownership does not include the selected box ids
- confidence: likely

## The chart insertion helper throws for a locked destination
- where: apps/guide-stoat/src/steps/47-diagram/chart.ts:81 (addChart)
- scenario: Call the exported addChart helper with a live page after locking the boxes layer in the tree. canAddChart reports a refusal for that same scene and page, but addChart checks only page existence and calls scene.add, which throws on a locked destination. A direct caller should get a refusal without a mutation attempt.
- evidence: read
- severity: low
- size: line
- cause: mutation helper omits its eligibility check
- confidence: sure

## Files read

apps/guide-stoat/src/steps/47-diagram/BoxColorSlider.tsx
apps/guide-stoat/src/steps/47-diagram/BoxInsert.tsx
apps/guide-stoat/src/steps/47-diagram/Inspector.tsx
apps/guide-stoat/src/steps/47-diagram/Panels.tsx
apps/guide-stoat/src/steps/47-diagram/SelectionList.tsx
apps/guide-stoat/src/steps/47-diagram/StencilPalette.tsx
apps/guide-stoat/src/steps/47-diagram/Stoat.css
apps/guide-stoat/src/steps/47-diagram/Stoat.tsx
apps/guide-stoat/src/steps/47-diagram/StylePanel.tsx
apps/guide-stoat/src/steps/47-diagram/autoLayout.ts
apps/guide-stoat/src/steps/47-diagram/chart.ts
apps/guide-stoat/src/steps/47-diagram/clipboard.ts

<!-- done: 7 findings, files read: 12 -->
