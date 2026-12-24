## Hidden boxes still attract connection drags
- where: apps/guide-stoat/src/steps/20-schemas/centers.ts:17 (BOX_CENTERS.collect)
- scenario: Hide Work through Paint order and drag a connection within reach of its former center → the source still offers that center and can draw a snap mark there, but the release picker cannot pick the hidden box. Hiding a box should remove its center from the drag's targets.
- evidence: read
- severity: medium
- size: line
- cause: center collection omits the scene visibility gate
- confidence: sure

## Recolor attempts to write locked boxes
- where: apps/guide-stoat/src/steps/20-schemas/edits.ts:49 (recolor)
- scenario: Lock Work through Paint order and invoke Recolor from Edit → the action includes a setData op for Work, and the default adapter calls scene.update, which rejects writes to locked nodes. The command should handle locked boxes without attempting a forbidden edit.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/20-schemas/edits.ts, apps/guide-stoat/src/steps/20-schemas/commands.ts
- size: function
- cause: recolor builds its batch without checking effective locks
- confidence: sure

## The Start color slider attempts to edit a locked box
- where: apps/guide-stoat/src/steps/20-schemas/edits.ts:69 (setBoxColor)
- scenario: Lock Start or its layer through Paint order and move Start's color slider → the handler calls scene.update on the locked box and throws. The control should refuse the edit while the lock applies.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/20-schemas/edits.ts, apps/guide-stoat/src/steps/20-schemas/Stoat.tsx
- size: line
- cause: the slider write checks node role only
- confidence: sure

## Add box throws when the boxes layer is locked
- where: apps/guide-stoat/src/steps/20-schemas/edits.ts:35 (addBox)
- scenario: Lock the boxes layer in Paint order with an empty row slot, then press B or click Add box → the action is enabled by the slot count, but scene.add refuses the locked layer and throws. The command should be unavailable while its destination is locked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/20-schemas/edits.ts, apps/guide-stoat/src/steps/20-schemas/Stoat.tsx
- size: function
- cause: availability and insertion omit the destination lock
- confidence: sure

## Shift has no effect during a connection drag
- where: apps/guide-stoat/src/steps/20-schemas/connect.ts:56 (connectAction)
- scenario: Hold Shift while dragging a connection diagonally in empty space → the preview follows the unconstrained pointer despite the action declaring that Shift constrains it. The snap solver uses its unrestricted plane whenever the request omits constrain.
- evidence: read
- severity: low
- size: line
- cause: the snap request supplies an origin but no constraint
- confidence: sure

## A raised link blocks another connection to the box below it
- where: apps/guide-stoat/src/steps/20-schemas/connect.ts:51 (connectAction)
- scenario: Connect Start to Work, select the line in the gap, and bring it to the front. Then drag a connection from Done to Work and let it snap to Work's center → the top hit is the raised link, so the action rejects the drop even though Work is under that point. The lookup should find the top box.
- evidence: read
- severity: medium
- size: function
- cause: the picker returns one hit before filtering by role
- confidence: sure

## Rounded boxes can be picked through their empty corners
- where: apps/guide-stoat/src/steps/20-schemas/drawBox.ts:50 (BOX_PAINTER)
- scenario: Zoom in and press inside a box's rectangular bounds but outside its rounded corner ink and pick tolerance → the shape picker accepts the full pose because the painter supplies no silhouette. Empty corners should pass the hit through.
- evidence: read
- severity: low
- size: function
- cause: the rounded draw path has no matching pick silhouette
- confidence: likely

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

<!-- done: 7 findings, files read: 15 -->
