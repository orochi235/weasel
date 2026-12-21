## Deleting an earlier added box makes the next box overlap a surviving one
- where: apps/guide-stoat/src/steps/16-tools/edits.ts:30 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, then add again. The count is one, so the new Box 2 lands directly over the surviving Box 2 instead of occupying the vacant first slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: occupied count used as next free slot
- confidence: sure

## Drawing or duplicating boxes can disable Add box with an empty row
- where: apps/guide-stoat/src/steps/16-tools/edits.ts:25 (addedBoxesOf)
- scenario: Draw four boxes outside the add row with the Box tool. Add box now refuses with “The row is full” even though no row boxes were added and all four slots are vacant.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/16-tools/Stoat.tsx
- size: design
- cause: every non-original box is counted as an Add box slot
- confidence: sure

## The Start slider announces blue when Start has a gradient or a custom fill
- where: apps/guide-stoat/src/steps/16-tools/Stoat.tsx:220 (StoatEditor)
- scenario: On the initial scene, choose Recolor to cycle Done's orange gradient onto Start. The slider snaps to its first stop and announces the blue hex value while Start is orange. It should represent a fill outside the palette.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unsupported fill mapped to the first palette entry
- confidence: sure

## Resizing a box leaves its label centered in the original rectangle
- where: apps/guide-stoat/src/steps/16-tools/drawBox.ts:69 (LABEL_PAINTER.paint)
- scenario: Use the kit resize handles to widen Start to the right. The mark's child still has its original 120-by-80 local pose, and the painter centers text in that pose. The label stays near the left side instead of following the resized box's center.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: label layout uses independently stored bounds
- confidence: sure

## Deeply nested boxes lose all indentation
- where: apps/guide-stoat/src/steps/16-tools/Stoat.css:85 (.stoat-list depth rules)
- scenario: Repeatedly group a box or group with another box until a member has four ancestors. SelectionList emits depth 4 but the CSS stops at 3, so the member appears flush with the root rows.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/16-tools/SelectionList.tsx
- size: line
- cause: hard-coded maximum indentation depth
- confidence: sure

## A history restore failure reports that Open failed after replacing the document
- where: apps/guide-stoat/src/steps/16-tools/file.ts:24 (openFromFile)
- scenario: Choose a document with a loadable scene and paired history containing an operation unavailable in this build. loadState replaces the current scene and clears its history, then strict history restoration throws. The status says the file could not be opened even though its scene has already displaced the user's document.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: destructive scene load precedes fallible history restore
- confidence: sure

## Files read

apps/guide-stoat/src/steps/16-tools/ActionButton.tsx
apps/guide-stoat/src/steps/16-tools/BoxInsert.tsx
apps/guide-stoat/src/steps/16-tools/DispatchLog.tsx
apps/guide-stoat/src/steps/16-tools/HistoryPanel.tsx
apps/guide-stoat/src/steps/16-tools/PageCaption.tsx
apps/guide-stoat/src/steps/16-tools/SelectionList.tsx
apps/guide-stoat/src/steps/16-tools/Stoat.css
apps/guide-stoat/src/steps/16-tools/Stoat.tsx
apps/guide-stoat/src/steps/16-tools/TreePanel.tsx
apps/guide-stoat/src/steps/16-tools/arrange.ts
apps/guide-stoat/src/steps/16-tools/bindings.ts
apps/guide-stoat/src/steps/16-tools/commands.ts
apps/guide-stoat/src/steps/16-tools/drawBox.ts
apps/guide-stoat/src/steps/16-tools/edits.ts
apps/guide-stoat/src/steps/16-tools/file.ts
apps/guide-stoat/src/steps/16-tools/menus.ts
apps/guide-stoat/src/steps/16-tools/move.ts
apps/guide-stoat/src/steps/16-tools/paint.ts
apps/guide-stoat/src/steps/16-tools/tools.ts

<!-- done: 6 findings, files read: 19 -->
