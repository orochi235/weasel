## Open accepts documents whose node data Stoat cannot render
- where: apps/guide-stoat/src/steps/32-editor/file.ts:35 (openFromFile)
- scenario: Open a scene-document from another Weasel editor with a node whose data has role "box" but no fill or stroke. The generic arguments to decodeSceneDocument do not validate StoatData. Open installs the node and reports success, and Stoat's box painter and color reader consume the missing fields. The file should be rejected before it replaces the active scene.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: unchecked app schema at the document boundary
- confidence: sure

## An older file read can replace a newer document
- where: apps/guide-stoat/src/steps/32-editor/file.ts:35 (openFromFile)
- scenario: Choose a large file in Open, then invoke New while File.text is pending. New installs a blank history and a fresh document, but the older read can still replace both and report Opened. A superseded Open should leave the newer document in place. The same race applies to two Opens whose reads finish in reverse order.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/commands.ts
- size: function
- cause: asynchronous document replacement has no supersession check
- confidence: sure

## Add Box stays enabled for a locked lane and throws
- where: apps/guide-stoat/src/steps/32-editor/edits.ts:32 (canAddBox)
- scenario: Lock the empty lane in Paint order and invoke Add Box. The capacity check enables it, but scene.add refuses to add under the locked lane. The action should refuse before trying to write.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: enablement checks capacity but omits the parent's lock
- confidence: sure

## Add Box reuses a surviving box's label after an earlier box is deleted
- where: apps/guide-stoat/src/steps/32-editor/edits.ts:43 (addBox)
- scenario: Add two boxes, delete Box 1, and add another. Both remaining boxes are named Box 2 because the label number comes from the surviving count. Adding should give the new box an unused default name.
- evidence: read
- severity: low
- fix:
- size: function
- cause: live box count used as a naming sequence
- confidence: sure

## A link runs backward through the overlap between two boxes
- where: apps/guide-stoat/src/steps/32-editor/link.ts:30 (endsOf)
- scenario: Connect two 120-wide boxes and move the right one until its center is only 90 units right of the other's, on the same row. Neither center is inside the other box. The source edge is at x=60 relative to the source center, and the destination edge is at x=30. The resulting arrow goes left through their shared interior even though the destination is to the right. The edge-to-edge link should be suppressed while there is no gap on the centerline.
- evidence: read
- severity: low
- fix:
- size: function
- cause: individual edge tests ignore the order of the two intersections
- confidence: sure

## Start's color slider can throw when Start is locked
- where: apps/guide-stoat/src/steps/32-editor/toolbars.tsx:103 (HistoryBar)
- scenario: Lock Start or its layer in Paint order, then drag or key-step Start's color slider. The slider still sends setBoxColor to scene.update, which throws for the lock. Disable the control while the target cannot be edited.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/edits.ts
- size: function
- cause: fixed-target control bypasses selection lock filtering
- confidence: sure

## Start's color slider shows blue for custom colors and absent targets
- where: apps/guide-stoat/src/steps/32-editor/toolbars.tsx:90 (HistoryBar)
- scenario: Paint Start with a color outside BOX_COLORS, give it the gradient via Recolor, or delete it. The active slider reports the first swatch as its value in all cases. It should represent an off-palette fill and disable or hide itself when Start is gone.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing and off-palette cases collapsed to swatch zero
- confidence: sure

## Canceling a color drag writes a palette color over Start's custom fill
- where: apps/guide-stoat/src/steps/32-editor/toolbars.tsx:103 (HistoryBar)
- scenario: Give Start a custom fill through Paint, drag the slider, then press Escape. Slider rolls back by emitting its initial thumb value, which was index zero even though Start had a different fill. The app writes blue in place of restoring the exact fill. It also seals history only on change, leaving the canceled drag's coalescing key open.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/edits.ts
- size: function
- cause: preview writes directly to scene history with a lossy rollback value
- confidence: sure

## Files read

apps/guide-stoat/src/steps/32-editor/edits.ts
apps/guide-stoat/src/steps/32-editor/file.ts
apps/guide-stoat/src/steps/32-editor/fonts.ts
apps/guide-stoat/src/steps/32-editor/handle.ts
apps/guide-stoat/src/steps/32-editor/label.ts
apps/guide-stoat/src/steps/32-editor/lane.ts
apps/guide-stoat/src/steps/32-editor/link.ts
apps/guide-stoat/src/steps/32-editor/menus.ts
apps/guide-stoat/src/steps/32-editor/paint.ts
apps/guide-stoat/src/steps/32-editor/prefs.ts
apps/guide-stoat/src/steps/32-editor/preset.ts
apps/guide-stoat/src/steps/32-editor/properties.ts
apps/guide-stoat/src/steps/32-editor/rulers.ts
apps/guide-stoat/src/steps/32-editor/shell.ts
apps/guide-stoat/src/steps/32-editor/stencilDrop.ts
apps/guide-stoat/src/steps/32-editor/stencilHandler.ts
apps/guide-stoat/src/steps/32-editor/stencils.ts
apps/guide-stoat/src/steps/32-editor/theme.ts
apps/guide-stoat/src/steps/32-editor/toolbars.tsx
apps/guide-stoat/src/steps/32-editor/tools.ts

<!-- done: 8 findings, files read: 20 -->
