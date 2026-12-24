## An older Open can overwrite the file chosen last
- where: apps/guide-stoat/src/steps/20-schemas/file.ts:29 (openFromFile)
- scenario: Choose a large saved document, then open a small one while the first file's text is still loading. The picker is released on selection. If the first read finishes last, it overwrites the second document, its history, and its status. The most recently chosen file should win, as in the guide's step 16.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/20-schemas/commands.ts
- size: function
- cause: no per-scene guard for overlapping reads
- confidence: sure

## Add box tries to insert into a locked layer
- where: apps/guide-stoat/src/steps/20-schemas/edits.ts:35 (addBox)
- scenario: Lock the boxes layer in Paint order while a row slot is free, then press B or click Add box. The command stays enabled and scene.add throws on the locked layer. The command should be unavailable while its destination is locked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx
- size: function
- cause: slot availability ignores the destination lock
- confidence: sure

## Recolor fails when a single box is locked
- where: apps/guide-stoat/src/steps/20-schemas/edits.ts:54 (recolor)
- scenario: Lock Work or its parent group in Paint order and choose Recolor. Work remains in render order, so the batch writes its data through scene.update, which throws and rolls back the edit. The command needs to respect locks and predict whether it can run.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/20-schemas/commands.ts
- size: function
- cause: paint-order traversal includes locked nodes
- confidence: sure

## Start's color slider attempts to edit a locked box
- where: apps/guide-stoat/src/steps/20-schemas/edits.ts:71 (setBoxColor)
- scenario: Lock Start in Paint order and move the color slider. Start still passes the role check and the update throws. The slider should be unavailable for a locked Start and its edit should honor the lock.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx
- size: function
- cause: color edit checks role without checking effective lock
- confidence: sure

## Connection drags snap to hidden boxes
- where: apps/guide-stoat/src/steps/20-schemas/centers.ts:16 (BOX_CENTERS.collect)
- scenario: Hide Work in Paint order and drag Start's connection handle near Work's former center. Render order still includes Work and drawnBox supplies its geometry, so the pointer can snap and show a center marker there. The drop picker excludes hidden nodes, so that center cannot accept the link. Hidden boxes should contribute no connection targets.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: center collection omits the visibility gate
- confidence: sure

## Shift does not constrain the connection preview
- where: apps/guide-stoat/src/steps/20-schemas/connect.ts:56 (connectAction)
- scenario: Hold Shift during a connection drag and move diagonally through empty space. The binding forwards the constrain modifier, but the request supplies no constraint, so inputFlat returns the entire plane and the line still follows the free pointer. The advertised Shift constraint should affect the preview.
- evidence: read
- severity: low
- fix:
- size: line
- cause: point snap request omits constrain
- confidence: sure

## Open accepts scene files with invalid Stoat box data
- where: apps/guide-stoat/src/steps/20-schemas/file.ts:29 (openFromFile)
- scenario: Save a Stoat document and open a copy whose Start node data is null, as can happen while editing the JSON by hand. The generic envelope decoder allows arbitrary node data, and its TypeScript arguments perform no runtime validation. Open replaces the current scene, after which the box painter's role check can throw. Open should reject incompatible data before replacing the current document.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: generic scene decoding is treated as application schema validation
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

<!-- done: 7 findings, files read: 15 -->
