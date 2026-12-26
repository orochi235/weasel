## Replaying a box insert ignores the original destination
- where: apps/guide-stoat/src/steps/47-diagram/BoxInsert.tsx:40 (BoxInsert)
- scenario: Draw a box inside an entered group, leave the group, then rerun the insert through the last-operation controls. The insert action's recorded parent is ignored and the box lands on the page or in the currently entered group. A recorded parent that has been deleted should cause refusal.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: recorded insert parent ignored
- confidence: sure

## A straight-line box drag creates a box with no area
- where: apps/guide-stoat/src/steps/47-diagram/BoxInsert.tsx:32 (BoxInsert)
- scenario: With the box tool, drag horizontally while keeping the same world y coordinate. The insert preview has no area and draws no box, but the custom commit inserts a zero-height box and label and records an undo entry. Release should decline the insert and restore the previous selection.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing insert extent validation
- confidence: sure

## An escaped stencil carry leaves a pointer session alive after unmount
- where: apps/guide-stoat/src/steps/47-diagram/StencilPalette.tsx:115 (StencilPalette)
- scenario: Press a stencil, hit Escape while holding the pointer, then unmount the guide before release. Escape removes the carry from the tracked set and opens a separate session. Unmount leaves that session's document and window listeners alive, and a later release can still arm a window-wide click suppressor. Unmount should cancel the release watcher along with active carries.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Escape release watcher is untracked
- confidence: sure

## Auto layout tests overlap against the lane's unrotated rectangle
- where: apps/guide-stoat/src/steps/47-diagram/autoLayout.ts:68 (autoLayout)
- scenario: Rotate the lane with the canvas rotation handle, then run Auto layout on a page whose planned box lands on the lane's rotated footprint beyond its original horizontal span. The collision check uses the pose's x, y, width, and height without accounting for rotation, so it can accept an overlapping placement or refuse an empty one.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rotated pose used as an axis-aligned rectangle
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

<!-- done: 4 findings, files read: 12 -->
