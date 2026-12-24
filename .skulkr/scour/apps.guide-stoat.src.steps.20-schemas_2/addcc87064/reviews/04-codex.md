## The Start color slider throws when Start is locked
- where: apps/guide-stoat/src/steps/20-schemas/edits.ts:68 (setBoxColor)
- scenario: Lock Start using its Paint order row, then move Start's color slider. The slider still calls setBoxColor, and scene.update refuses the locked node by throwing. The color edit should be unavailable while Start is locked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx
- size: function
- cause: the slider and its write path omit the scene lock check
- confidence: sure

## Open accepts a foreign scene document that Stoat cannot render
- where: apps/guide-stoat/src/steps/20-schemas/file.ts:29 (openFromFile)
- scenario: Open a structurally valid scene document with a boxes layer and a rect mark whose application data is null. The decoder checks the envelope and snapshot structure and casts the generic data. The scene is replaced, then Stoat's painter tries to read node.data.role and throws. Open should reject incompatible node data before replacing the current document.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: the app trusts generic type parameters to validate file contents
- confidence: sure

## Add box stays enabled on the locked boxes layer
- where: apps/guide-stoat/src/steps/20-schemas/edits.ts:31 (addBox)
- scenario: Lock the boxes layer in Paint order while a row slot is free, then press B or click Add box. The command's capacity check still passes, and scene.add throws because the destination layer is locked. The action should refuse the edit before entering the batch.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx
- size: function
- cause: availability checks capacity but omits the destination layer lock
- confidence: sure

## Recolor attempts to write to locked boxes
- where: apps/guide-stoat/src/steps/20-schemas/edits.ts:48 (recolor)
- scenario: Lock Work in Paint order and invoke Edit → Recolor. Recolor still emits a setData op for Work, and the adapter's scene.update rejects that write. Recolor should either rotate the fills of editable boxes or declare the whole command unavailable when its rotation includes a locked box.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/20-schemas/commands.ts
- size: function
- cause: the batch is built from all boxes without accounting for locks
- confidence: sure

## Connect snaps to the centers of hidden boxes
- where: apps/guide-stoat/src/steps/20-schemas/centers.ts:16 (BOX_CENTERS.collect)
- scenario: Hide Work or its parent group in Paint order, select Start, and drag its connection handle near Work's former center. Render order still contains Work and the session still supplies its measured bounds, so the connector can snap to and mark an invisible target that the final pick cannot choose. Hidden boxes should supply no centers.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the center source omits the effective visibility check
- confidence: sure

## A guide can pull the endpoint off the box under the release pointer
- where: apps/guide-stoat/src/steps/20-schemas/connect.ts:74 (connectAction)
- scenario: Put a vertical ruler guide just outside a target box's left edge, then release a connection a few pixels inside that edge near its middle and away from the center's snap reach. The guide can snap the endpoint outside the box, so the final pick misses and no link is added even though the pointer was released over the target. The release should still connect to the box under the pointer when the snapped point has no valid box.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the final target pick uses only the snapped point
- confidence: likely

## Resizing a box leaves its label centered in the old rectangle
- where: apps/guide-stoat/src/steps/20-schemas/drawBox.ts:71 (LABEL_PAINTER)
- scenario: Select Start and drag its right resize handle far to the right. The resize writes the box's width, and the child label retains its original 120-by-80 pose. The painter still centers Start in that child pose, leaving the text near the left side of the enlarged box. The label should track the box's resized rectangle.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx, apps/guide-stoat/src/steps/20-schemas/BoxInsert.tsx, apps/guide-stoat/src/steps/20-schemas/edits.ts
- size: design
- cause: a fixed child pose duplicates the parent box dimensions
- confidence: sure

## Modified clicks on a connection handle have no binding to absorb them
- where: apps/guide-stoat/src/steps/20-schemas/connect.ts:108 (connectContribution)
- scenario: Hold Shift to constrain a connection, press its handle, and release before crossing the drag threshold. The handle claims the pointer, but its click binding only accepts an unmodified press. The click goes unmatched and produces the dropped-claim warning that the grab action is meant to avoid.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the grab binding omits the modifiers accepted by the drag binding
- confidence: sure

## Files read

apps/guide-stoat/src/steps/20-schemas/TreePanel.tsx
apps/guide-stoat/src/steps/20-schemas/arrange.ts
apps/guide-stoat/src/steps/20-schemas/centers.ts
apps/guide-stoat/src/steps/20-schemas/commands.ts
apps/guide-stoat/src/steps/20-schemas/connect.ts
apps/guide-stoat/src/steps/20-schemas/drawBox.ts
apps/guide-stoat/src/steps/20-schemas/edits.ts
apps/guide-stoat/src/steps/20-schemas/file.ts
apps/guide-stoat/src/steps/20-schemas/handle.ts
apps/guide-stoat/src/steps/20-schemas/menus.ts
apps/guide-stoat/src/steps/20-schemas/paint.ts
apps/guide-stoat/src/steps/20-schemas/prefs.ts
apps/guide-stoat/src/steps/20-schemas/preset.ts
apps/guide-stoat/src/steps/20-schemas/rulers.ts
apps/guide-stoat/src/steps/20-schemas/tools.ts

<!-- done: 8 findings, files read: 15 -->
