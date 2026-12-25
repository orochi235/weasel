## An older Open can overwrite the last file selected
- where: apps/guide-stoat/src/steps/30-kit/file.ts:29 (openFromFile)
- scenario: Choose a large saved Stoat document, then use a fresh Open gesture to choose a small one while the first read is pending. If the small read completes first, the large read later replaces its scene, undo history, and status. The last chosen file should win. Step 16 already handles this sequence with a per-scene latest token taken after the picker returns a file.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/30-kit/commands.ts
- size: function
- cause: unguarded asynchronous file reads
- confidence: sure

## Overlapping boxes can reverse the visible connector
- where: apps/guide-stoat/src/steps/30-kit/link.ts:34 (endsOf)
- scenario: Connect two 120-wide boxes on one horizontal line, then move the target until its center is 90 units right of the source center. Both centers are still outside the opposite box, but the source exit is 60 units from its center and the target entry is only 30 units from that same center. The segment runs left and points into the source side. Hide the connector while there is no exposed gap.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: endpoint clipping without checking endpoint order
- confidence: sure

## Direct Add box calls can overfill a lane
- where: apps/guide-stoat/src/steps/30-kit/edits.ts:42 (addBox)
- scenario: Call the exported Add box helper five times on the opening scene. The fifth call inserts a fifth child into the lane even though canAddBox returns The lane is full and the drop policy refuses a fifth box.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: insertion checks lane existence only
- confidence: sure

## Canceling a color drag can destroy Start's gradient
- where: apps/guide-stoat/src/steps/30-kit/toolbars.tsx:94 (HistoryBar)
- scenario: Invoke Recolor twice on the opening document so Start receives Done's gradient, then move its color slider and press Escape. The slider rolls back by sending its starting thumb value of zero to onInput, which writes blue. The original gradient should survive a canceled edit.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: fallback slider index doubles as rollback data
- confidence: sure

## A canceled slider drag can merge with the next drag's history
- where: apps/guide-stoat/src/steps/30-kit/toolbars.tsx:108 (HistoryBar)
- scenario: Drag Start's color from blue to another swatch and press Escape, then start and finish another color drag. The first drag applies history-producing writes through onInput, but Escape bypasses the sole seal callback. The next drag can coalesce with that canceled edit using the same color key. Cancel should discard its preview and end its history scope.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/30-kit/edits.ts
- size: function
- cause: live history writes with no cancellation lifecycle
- confidence: likely

## Start's color slider remains interactive after Start is deleted
- where: apps/guide-stoat/src/steps/30-kit/toolbars.tsx:94 (HistoryBar)
- scenario: Delete Start and then operate the History toolbar's Start color slider. It reports the first swatch and accepts input, but setBoxColor returns without changing anything because Start is absent. The slider should be unavailable until there is a Start box to edit.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: missing target is treated as the first swatch
- confidence: sure

## Files read

apps/guide-stoat/src/steps/30-kit/edits.ts
apps/guide-stoat/src/steps/30-kit/file.ts
apps/guide-stoat/src/steps/30-kit/fonts.ts
apps/guide-stoat/src/steps/30-kit/handle.ts
apps/guide-stoat/src/steps/30-kit/label.ts
apps/guide-stoat/src/steps/30-kit/lane.ts
apps/guide-stoat/src/steps/30-kit/link.ts
apps/guide-stoat/src/steps/30-kit/menus.ts
apps/guide-stoat/src/steps/30-kit/pages.ts
apps/guide-stoat/src/steps/30-kit/paint.ts
apps/guide-stoat/src/steps/30-kit/prefs.ts
apps/guide-stoat/src/steps/30-kit/preset.ts
apps/guide-stoat/src/steps/30-kit/properties.ts
apps/guide-stoat/src/steps/30-kit/rulers.ts
apps/guide-stoat/src/steps/30-kit/shell.ts
apps/guide-stoat/src/steps/30-kit/stencilDrop.ts
apps/guide-stoat/src/steps/30-kit/stencilHandler.ts
apps/guide-stoat/src/steps/30-kit/stencils.ts
apps/guide-stoat/src/steps/30-kit/toolbars.tsx
apps/guide-stoat/src/steps/30-kit/tools.ts

<!-- done: 6 findings, files read: 20 -->
