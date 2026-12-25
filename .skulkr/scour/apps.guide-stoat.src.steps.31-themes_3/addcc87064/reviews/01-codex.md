## Drawn boxes advance the Add Box label and color sequence
- where: apps/guide-stoat/src/steps/31-themes/edits.ts:22 (addedBoxesOf)
- scenario: Open Stoat, draw a box with the Box tool or click a stencil, then invoke Add Box for the first time. The new lane box is labeled Box 2 and gets the second palette color because the existing drawn or stencil box counts as an Add Box result. Only boxes made by Add Box should advance that sequence.
- evidence: read
- severity: low
- fix: none
- size: design
- cause: creation source inferred from absence among opening IDs
- confidence: sure

## A connector reverses direction when its boxes partially overlap
- where: apps/guide-stoat/src/steps/31-themes/link.ts:30 (endsOf)
- scenario: Connect two 120-by-80 boxes and drag them onto the same horizontal line with their centers 90 units apart. With centers at x=0 and x=90, the computed source exit is x=60 and the target entry is x=30. The connector draws backward through the shared area with its arrowhead facing the source. There is no gap to draw a straight connector through in this state.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: intersection ordering unchecked
- confidence: sure

## Diagonal links can stop outside a box's rounded corner
- where: apps/guide-stoat/src/steps/31-themes/link.ts:16 (edgeToward)
- scenario: Connect two standard 120-by-80 boxes with a center offset of 180 horizontally and 120 vertically. The target arrow endpoint falls exactly at the target's bounding rectangle corner. Stoat paints that corner with a radius of 10, so the arrow stops outside the visibly painted box instead of touching its outline.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/31-themes/drawBox.ts
- size: function
- cause: link clipping uses square corners
- confidence: sure

## Add Box is enabled when the lane is locked
- where: apps/guide-stoat/src/steps/31-themes/edits.ts:32 (canAddBox)
- scenario: In Paint order, lock the opening lane while it still has an empty slot. Add Box stays enabled because the lane exists and has room. Its first scene.add then throws when the scene refuses an insert under the locked parent. The command should refuse before writing and explain the lock.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: admission checks capacity without checking writability
- confidence: sure

## Recolor refuses the entire edit when a box is locked
- where: apps/guide-stoat/src/steps/31-themes/edits.ts:59 (recolor)
- scenario: Lock one visible box in Paint order and invoke Edit → Recolor. Recolor still builds a setData op for the locked box. The scene's update guard rejects that write, so the enabled command cannot perform its advertised rotation. The action should report the lock or define a rotation among editable boxes.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/commands.ts
- size: function
- cause: the operation includes locked nodes without an admission check
- confidence: sure

## The Inspector offers a Y edit the lane layout immediately overwrites
- where: apps/guide-stoat/src/steps/31-themes/properties.ts:18 (BOX_PROPERTIES)
- scenario: Select a box inside the lane, then enter a different Y in the Inspector. The write schedules its parent's layout, whose row slots center every child vertically. The box returns to its original Y even though the Inspector presents Y as an editable position. Manually positioned boxes outside the lane keep the same edit.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/Panels.tsx
- size: function
- cause: position fields ignore layout ownership
- confidence: sure

## The history slider displays a color even when Start has a different fill or is missing
- where: apps/guide-stoat/src/steps/31-themes/toolbars.tsx:95 (HistoryBar)
- scenario: Recolor until Start receives the opening gradient, or delete Start. The slider still announces the first swatch, #9ecae1. With the gradient, that swatch is falsely shown as the current color. With Start deleted the slider remains interactive and its writes do nothing. The control should represent a custom fill and disable itself when its target is missing.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: missing node and unlisted paint both become palette index zero
- confidence: sure

## Canceling the history slider can replace the original fill
- where: apps/guide-stoat/src/steps/31-themes/toolbars.tsx:108 (HistoryBar)
- scenario: Recolor until Start has the gradient, drag its color slider and press Escape. Slider rolls back by sending its initial thumb index through onInput, so Stoat writes the first solid swatch in place of the original gradient. The same rollback loses any custom solid color outside BOX_COLORS. Escape should restore the exact starting fill.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/edits.ts
- size: function
- cause: rollback stores a palette index rather than the starting fill
- confidence: sure

## Canceling a color drag leaves the history coalescing window open
- where: apps/guide-stoat/src/steps/31-themes/toolbars.tsx:109 (HistoryBar)
- scenario: With Start at a palette color, drag the slider, press Escape, then make another color edit without an intervening command. Cancel sends the starting color through onInput but does not call onChange. The Color entry survives and remains open for coalescing, so the next edit folds into the canceled edit. Cancel should discard the canceled scene edit and close its history boundary.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/edits.ts
- size: function
- cause: scene history is finalized only on commit
- confidence: sure

## The history slider attempts to mutate a locked Start box
- where: apps/guide-stoat/src/steps/31-themes/toolbars.tsx:108 (HistoryBar)
- scenario: Lock Start in Paint order and move the color slider. The slider still accepts input and calls setBoxColor, which uses scene.update and throws when the lock guard refuses. The slider should disable editing for an effectively locked Start.
- evidence: read
- severity: medium
- fix: none
- size: line
- cause: slider ignores target writability
- confidence: sure

## An earlier Open can overwrite a document opened later
- where: apps/guide-stoat/src/steps/31-themes/file.ts:29 (openFromFile)
- scenario: Open a large Stoat file containing pasted images, then invoke Open again and choose a small Stoat file while the first file's text is still being read. The picker releases its lock when a file is chosen. If the second read finishes first, the first callback can subsequently replace the scene, history, and status from the newer Open. A superseded read should be ignored or Open should stay busy through the load.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/31-themes/commands.ts
- size: function
- cause: no ownership check after the asynchronous read
- confidence: sure

## Duplicate can put a fifth box in a four-box lane
- where: apps/guide-stoat/src/steps/31-themes/lane.ts:7 (LANE_LAYOUT)
- scenario: Fill the lane with Add Box, select a box in that lane, and press Duplicate in the Edit toolbar. Duplicate keeps the source parent and inserts directly. It never asks LaneDrops, and rowSlots computes a valid five-child layout, so the lane holds five boxes after both drag and Add Box have started refusing further arrivals. The capacity should also hold for duplication.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/preset.ts
- size: design
- cause: the capacity is enforced only at specific input paths
- confidence: sure

## Files read

apps/guide-stoat/src/steps/31-themes/edits.ts
apps/guide-stoat/src/steps/31-themes/file.ts
apps/guide-stoat/src/steps/31-themes/fonts.ts
apps/guide-stoat/src/steps/31-themes/handle.ts
apps/guide-stoat/src/steps/31-themes/label.ts
apps/guide-stoat/src/steps/31-themes/lane.ts
apps/guide-stoat/src/steps/31-themes/link.ts
apps/guide-stoat/src/steps/31-themes/menus.ts
apps/guide-stoat/src/steps/31-themes/pages.ts
apps/guide-stoat/src/steps/31-themes/paint.ts
apps/guide-stoat/src/steps/31-themes/prefs.ts
apps/guide-stoat/src/steps/31-themes/preset.ts
apps/guide-stoat/src/steps/31-themes/properties.ts
apps/guide-stoat/src/steps/31-themes/rulers.ts
apps/guide-stoat/src/steps/31-themes/shell.ts
apps/guide-stoat/src/steps/31-themes/stencilDrop.ts
apps/guide-stoat/src/steps/31-themes/stencilHandler.ts
apps/guide-stoat/src/steps/31-themes/stencils.ts
apps/guide-stoat/src/steps/31-themes/theme.ts
apps/guide-stoat/src/steps/31-themes/toolbars.tsx
apps/guide-stoat/src/steps/31-themes/tools.ts

<!-- done: 12 findings, files read: 21 -->
