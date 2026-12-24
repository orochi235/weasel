## Start’s color slider stays active when the document has no Start box
- where: apps/guide-stoat/src/steps/40-export/toolbars.tsx:99 (HistoryBar)
- scenario: Choose Open Large Document or delete Start → the slider still announces blue and accepts edits, but setBoxColor returns without painting anything. The control should be unavailable until its target exists.
- evidence: read
- severity: low
- size: line
- cause: missing target treated as the first palette color
- confidence: sure

## Canceling a Start color drag replaces a custom fill with blue
- where: apps/guide-stoat/src/steps/40-export/toolbars.tsx:103 (HistoryBar)
- scenario: Paint Start with a custom color, then begin dragging its color slider and cancel the gesture → the slider rolls back through onInput to index zero, which writes blue. Cancel should restore the actual custom fill.
- evidence: read
- severity: medium
- size: function
- cause: rollback restores a palette index instead of the original fill
- confidence: sure

## A canceled color drag can merge into the next drag’s undo entry
- where: apps/guide-stoat/src/steps/40-export/toolbars.tsx:104 (HistoryBar)
- scenario: Move Start’s color slider and cancel, then drag again → only onChange seals the coalescing key, and cancellation does not call onChange. The next gesture reuses the open color entry instead of starting its own.
- evidence: read
- severity: low
- size: function
- cause: missing history boundary on cancel
- confidence: likely

## Connection handles remain available for boxes hidden inside collapsed groups
- where: apps/guide-stoat/src/steps/40-export/handle.ts:35 (connectAffordance)
- scenario: Open the large document, zoom in, select a box in a group, then zoom out until the group collapses → the selected box still supplies an exclusive connection region even though the canvas draws only the group. The handle should disappear with its target so clicking the collapsed group cannot start a connection from a hidden box.
- evidence: read
- severity: medium
- size: function
- cause: selection filtered by role without checking the current level of detail
- confidence: sure

## Overlapping boxes can draw a link with its arrow pointing back toward the source
- where: apps/guide-stoat/src/steps/40-export/link.ts:33 (endsOf)
- scenario: Connect two 120-unit-wide boxes, then move them onto the same row with the destination 90 units to the right of the source → both centers are outside the other box, but the source’s right edge is 30 units to the right of the destination’s left edge. The generated segment points left and its end marker points away from the destination center. There is no forward gap between these facing edges, so the straight link should be suppressed or routed around the overlap.
- evidence: read
- severity: low
- size: function
- cause: edge intersections checked independently without checking endpoint order
- confidence: sure

## Files read

apps/guide-stoat/src/steps/40-export/exporting.ts
apps/guide-stoat/src/steps/40-export/file.ts
apps/guide-stoat/src/steps/40-export/fonts.ts
apps/guide-stoat/src/steps/40-export/handle.ts
apps/guide-stoat/src/steps/40-export/icons.ts
apps/guide-stoat/src/steps/40-export/label.ts
apps/guide-stoat/src/steps/40-export/lane.ts
apps/guide-stoat/src/steps/40-export/large.ts
apps/guide-stoat/src/steps/40-export/link.ts
apps/guide-stoat/src/steps/40-export/menus.ts
apps/guide-stoat/src/steps/40-export/paint.ts
apps/guide-stoat/src/steps/40-export/prefs.ts
apps/guide-stoat/src/steps/40-export/preset.ts
apps/guide-stoat/src/steps/40-export/properties.ts
apps/guide-stoat/src/steps/40-export/rulers.ts
apps/guide-stoat/src/steps/40-export/shell.ts
apps/guide-stoat/src/steps/40-export/stencilDrop.ts
apps/guide-stoat/src/steps/40-export/stencilHandler.ts
apps/guide-stoat/src/steps/40-export/stencils.ts
apps/guide-stoat/src/steps/40-export/theme.ts
apps/guide-stoat/src/steps/40-export/toolbars.tsx
apps/guide-stoat/src/steps/40-export/tools.ts

<!-- done: 5 findings, files read: 22 -->
