## Hiding a page leaves its paper and caption visible
- where: apps/guide-stoat/src/steps/26-text/Stoat.tsx:108 (StoatEditor)
- scenario: Switch off page-1 in Paint order. Its contents disappear, while the white sheet remains in both canvases and the main canvas still names it. The page visibility toggle should hide the sheet and caption as well.
- evidence: read
- severity: medium
- size: function
- cause: Paper and captions use all placed pages without consulting visibility
- confidence: sure

## The Start color slider shows a false value for custom fills
- where: apps/guide-stoat/src/steps/26-text/Stoat.tsx:213 (StoatEditor)
- scenario: Set Start's fill to a gradient using Style. The slider announces blue even though Start is not blue. Moving its input to the advertised current stop can also require visiting another stop first.
- evidence: read
- severity: low
- size: function
- cause: The slider maps an unknown palette index to blue
- confidence: sure

## Open can accept incompatible box data and crash on render
- where: apps/guide-stoat/src/steps/26-text/file.ts:28 (openFromFile)
- scenario: Save a Stoat file, remove a box's fill field from its data in the JSON, and open it. The core decoder checks snapshot structure without validating the app's data. The box painter and Style panel subsequently dereference the missing fill. Open should reject incompatible data before replacing the document.
- evidence: read
- severity: medium
- size: function
- cause: Unchecked application data at the file boundary
- confidence: sure

## Add box stays enabled for a locked lane
- where: apps/guide-stoat/src/steps/26-text/edits.ts:35 (canAddBox)
- scenario: Lock Lane in Paint order while it has a free slot, then use Add box or press B. The action advertises availability and the scene rejects inserting into the locked parent. The command should refuse with a lock reason.
- evidence: read
- severity: medium
- size: function
- cause: Availability checks capacity but omits inherited locks
- confidence: sure

## The Start color slider attempts to edit a locked box
- where: apps/guide-stoat/src/steps/26-text/edits.ts:82 (setBoxColor)
- scenario: Lock Start in Paint order and move the Start color slider. It calls scene.update on the locked node, which throws. The slider should be disabled until Start can be edited.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/26-text/Stoat.tsx
- size: function
- cause: Slider and writer omit the lock gate
- confidence: sure

## Recolor tries to change locked boxes
- where: apps/guide-stoat/src/steps/26-text/edits.ts:65 (recolor)
- scenario: Lock Start in Paint order and choose Recolor. The command still includes Start in its batch, so the normal lock guard rejects the write. Recolor should skip locked boxes or refuse before submitting the batch.
- evidence: read
- severity: medium
- size: function
- cause: The batch is built from all boxes without checking locks
- confidence: sure

## Connection snapping offers hidden boxes
- where: apps/guide-stoat/src/steps/26-text/centers.ts:17 (collect)
- scenario: Hide a box, then drag a connection within 24 screen pixels of its former center. The source walks structural render order, which includes hidden nodes, and can snap to the invisible center even though a drop there cannot pick that box. Hidden boxes should offer no target.
- evidence: read
- severity: medium
- size: function
- cause: Snap candidates omit effective visibility checks
- confidence: likely

## Box labels retain their original layout when the box is resized
- where: apps/guide-stoat/src/steps/26-text/document.ts:44 (label)
- scenario: Resize Start from 120 by 80 to a much wider box. Its label keeps a fixed 120 by 80 child pose and stays centered at the old position. A label that fills its box should follow the resized bounds. The same fixed child geometry is used for drawn and lane-added boxes.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/26-text/BoxInsert.tsx, apps/guide-stoat/src/steps/26-text/edits.ts, apps/guide-stoat/src/steps/26-text/label.ts
- size: function
- cause: Child label dimensions are captured only at insertion
- confidence: likely

## Overview resizing omits Stoat's minimum box size
- where: apps/guide-stoat/src/steps/26-text/Stoat.tsx:275 (StoatEditor)
- scenario: Select the same box in the main canvas and in the interactive overview and drag a resize handle inward. Only the main canvas supplies the 60 by 40 clamp. The overview can change the shared box to a size the main canvas refuses.
- evidence: read
- severity: medium
- size: function
- cause: Resize behavior is configured on only one canvas
- confidence: likely

## Canceling a color drag can replace a gradient with blue
- where: apps/guide-stoat/src/steps/26-text/Stoat.tsx:214 (StoatEditor)
- scenario: Give Start a gradient, move the color slider, then press Escape. The slider's rollback reports its starting numeric value, which Stoat mapped to blue. The preview writes are already in history and the rollback writes blue instead of restoring the gradient. Cancellation should restore the original paint and leave no committed edit.
- evidence: read
- severity: medium
- size: function
- cause: Committed writes during preview with rollback represented as a palette index
- confidence: sure

## A connector can send its arrow backward between overlapping boxes
- where: apps/guide-stoat/src/steps/26-text/link.ts:32 (endsOf)
- scenario: Place two 120-unit-wide boxes with centers 90 units apart and connect them. Each center is outside the other box, so both intersections are accepted, but the source exit is 60 units along the centerline and the target entry is only 30 units along it. The line runs backward through the overlap and its arrow points away from the target center. The connector should suppress the segment while its endpoints cross.
- evidence: read
- severity: low
- size: function
- cause: Independent center containment checks miss reversed edge order
- confidence: sure

## Files read

apps/guide-stoat/src/steps/26-text/ActionButton.tsx
apps/guide-stoat/src/steps/26-text/BoxInsert.tsx
apps/guide-stoat/src/steps/26-text/DispatchLog.tsx
apps/guide-stoat/src/steps/26-text/GridField.tsx
apps/guide-stoat/src/steps/26-text/HistoryPanel.tsx
apps/guide-stoat/src/steps/26-text/PageCaption.tsx
apps/guide-stoat/src/steps/26-text/Preferences.tsx
apps/guide-stoat/src/steps/26-text/SelectionList.tsx
apps/guide-stoat/src/steps/26-text/Stoat.css
apps/guide-stoat/src/steps/26-text/Stoat.tsx
apps/guide-stoat/src/steps/26-text/StylePanel.tsx
apps/guide-stoat/src/steps/26-text/TreePanel.tsx
apps/guide-stoat/src/steps/26-text/arrange.ts
apps/guide-stoat/src/steps/26-text/centers.ts
apps/guide-stoat/src/steps/26-text/commands.ts
apps/guide-stoat/src/steps/26-text/connect.ts
apps/guide-stoat/src/steps/26-text/document.ts
apps/guide-stoat/src/steps/26-text/drawBox.ts
apps/guide-stoat/src/steps/26-text/edits.ts
apps/guide-stoat/src/steps/26-text/file.ts
apps/guide-stoat/src/steps/26-text/fonts.ts
apps/guide-stoat/src/steps/26-text/handle.ts
apps/guide-stoat/src/steps/26-text/label.ts
apps/guide-stoat/src/steps/26-text/lane.ts
apps/guide-stoat/src/steps/26-text/link.ts
apps/guide-stoat/src/steps/26-text/menus.ts
apps/guide-stoat/src/steps/26-text/pages.ts
apps/guide-stoat/src/steps/26-text/paint.ts
apps/guide-stoat/src/steps/26-text/prefs.ts
apps/guide-stoat/src/steps/26-text/preset.ts
apps/guide-stoat/src/steps/26-text/properties.ts
apps/guide-stoat/src/steps/26-text/rulers.ts
apps/guide-stoat/src/steps/26-text/tools.ts
<!-- done: 11 findings, files read: 33 -->
