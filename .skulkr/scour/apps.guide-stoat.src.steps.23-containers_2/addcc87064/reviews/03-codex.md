## A slower Open can overwrite a document opened later
- where: apps/guide-stoat/src/steps/23-containers/file.ts:29 (openFromFile)
- scenario: Choose a large saved document, then use Open again and choose a small one while the first file is still being read. The small document can load first, then the older request replaces it and its history. The latest Open should win.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/commands.ts
- size: function
- cause: overlapping asynchronous loads commit without checking request order
- confidence: sure

## Open accepts box data that the inspector cannot read
- where: apps/guide-stoat/src/steps/23-containers/file.ts:29 (openFromFile)
- scenario: Open a structurally valid scene document with a node named start whose data is {"role":"box"}, for example after a manual JSON edit removes its fill. The decoder checks the scene envelope and treats node data as opaque. The load replaces the current document, and Stoat's next render calls colorIndexOf, which dereferences the missing fill. Open should reject incompatible node data before loading.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: generic decode type arguments substitute for runtime validation
- confidence: sure

## Drawing a box advances the Add box label and palette
- where: apps/guide-stoat/src/steps/23-containers/edits.ts:21 (addedBoxesOf)
- scenario: Draw a box with the Box tool in a fresh document, then use Add box for the first time. The drawn box counts toward Add box, so the first lane box is numbered Box 2 and uses the second palette entry.
- evidence: read
- severity: low
- fix: same file
- size: design
- cause: origin inferred by excluding only opening ids
- confidence: sure

## Add box reuses a surviving box's label after deletion
- where: apps/guide-stoat/src/steps/23-containers/edits.ts:43 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, then add again. The new label is Box 2, so two boxes have the same generated name in the scene list.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: live box count used as a label sequence
- confidence: sure

## Add box advertises a free slot in a locked lane
- where: apps/guide-stoat/src/steps/23-containers/edits.ts:31 (canAddBox)
- scenario: Lock the lane in Paint order while it has fewer than four children. Add box stays enabled, but invoking it attempts scene.add under the locked lane, which throws. The action should refuse before attempting the edit.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: capacity check omits effective scene lock
- confidence: sure

## Recolor tries to write locked boxes
- where: apps/guide-stoat/src/steps/23-containers/edits.ts:63 (recolor)
- scenario: Lock Work in Paint order, then choose Recolor. The command still queues a setData for Work, and the scene rejects that write. The command should handle the lock before submitting the rotation of fills.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/commands.ts
- size: function
- cause: bulk recolor ignores effective locks
- confidence: sure

## The color slider attempts a forbidden write to locked Start
- where: apps/guide-stoat/src/steps/23-containers/edits.ts:80 (setBoxColor)
- scenario: Lock Start in Paint order and drag Start's color slider. The setter still calls scene.update, which throws on the locked node. The slider should be unavailable and its setter should respect the lock.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/Stoat.tsx
- size: function
- cause: color controls check the node role only
- confidence: sure

## Duplicating a lane child bypasses the four-box limit
- where: apps/guide-stoat/src/steps/23-containers/lane.ts:22 (LaneDrops)
- scenario: Fill the lane with four boxes, select one inside it and use the toolbar's Duplicate action. The copy is inserted under the same parent without consulting canDropInto, and the layout makes room for a fifth box even though a fifth box is refused on drop.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/preset.ts, packages/core/src/interactions/actions/defaults/copySubtree.ts
- size: design
- cause: container limit enforced only on drop and Add box
- confidence: sure

## A resized box keeps its label centered in the original dimensions
- where: apps/guide-stoat/src/steps/23-containers/drawBox.ts:81 (LABEL_PAINTER)
- scenario: Drag Start's right resize handle to double its width. Resize writes the selected box pose and the child keeps its own 120-by-80 pose, so Start's label stays centered in the original left portion instead of the resized box.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/document.ts, apps/guide-stoat/src/steps/23-containers/edits.ts, apps/guide-stoat/src/steps/23-containers/BoxInsert.tsx
- size: design
- cause: label bounds captured once at creation
- confidence: sure

## Files read

apps/guide-stoat/src/steps/23-containers/arrange.ts
apps/guide-stoat/src/steps/23-containers/centers.ts
apps/guide-stoat/src/steps/23-containers/commands.ts
apps/guide-stoat/src/steps/23-containers/connect.ts
apps/guide-stoat/src/steps/23-containers/document.ts
apps/guide-stoat/src/steps/23-containers/drawBox.ts
apps/guide-stoat/src/steps/23-containers/edits.ts
apps/guide-stoat/src/steps/23-containers/file.ts
apps/guide-stoat/src/steps/23-containers/handle.ts
apps/guide-stoat/src/steps/23-containers/lane.ts
apps/guide-stoat/src/steps/23-containers/menus.ts
apps/guide-stoat/src/steps/23-containers/pages.ts
apps/guide-stoat/src/steps/23-containers/paint.ts
apps/guide-stoat/src/steps/23-containers/prefs.ts
apps/guide-stoat/src/steps/23-containers/preset.ts
apps/guide-stoat/src/steps/23-containers/properties.ts
apps/guide-stoat/src/steps/23-containers/rulers.ts
apps/guide-stoat/src/steps/23-containers/tools.ts

<!-- done: 9 findings, files read: 18 -->
