## Add box throws when the lane is locked
- where: apps/guide-stoat/src/steps/27-clipboard/edits.ts:32 (canAddBox)
- scenario: Lock the lane in the tree while it still has room, then use Add box. The action stays enabled because it only checks capacity, and scene.add throws when its parent lock guard checks the lane.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: add action ignores the destination lock
- confidence: sure

## Deleting an earlier box makes Add box reuse a live label
- where: apps/guide-stoat/src/steps/27-clipboard/edits.ts:43 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, then add another. Two live boxes now say Box 2 because the next label is computed from the surviving count.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: surviving count used as a sequence number
- confidence: sure

## A link points backwards when two boxes overlap between their centers
- where: apps/guide-stoat/src/steps/27-clipboard/link.ts:30 (endsOf)
- scenario: Connect two 120-unit-wide boxes and move them to the same row with their centers 90 units apart. Each center is outside the other box, but the source exit is 60 units from its center and the target entry is only 30 units from that center. The resulting line runs backwards and ends inside the source box.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: edge intersections accepted in reversed order
- confidence: sure

## Duplicate can put a fifth box in the lane
- where: apps/guide-stoat/src/steps/27-clipboard/lane.ts:8 (LANE_LAYOUT)
- scenario: Fill the lane with Add box and duplicate one of its children. Duplicate copies the node under its original parent without going through LaneDrops, and the unrestricted row layout gives the fifth box a slot despite the stated four-box limit.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/edit/duplicate.ts
- size: design
- cause: capacity enforced only on specific entry points
- confidence: sure

## Recolor cannot recolor any box when one box is locked
- where: apps/guide-stoat/src/steps/27-clipboard/edits.ts:60 (recolor)
- scenario: Lock Work in the tree and run Recolor. It remains enabled and includes Work in the batch. The setData adapter calls scene.update on the locked node, which refuses the batch instead of leaving the locked box alone or disabling Recolor with a reason.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/27-clipboard/commands.ts
- size: function
- cause: no lock check before building recolor operations
- confidence: sure

## Start's color slider attempts to edit a locked box
- where: apps/guide-stoat/src/steps/27-clipboard/edits.ts:82 (setBoxColor)
- scenario: Lock Start from the tree, then drag its color slider. The slider remains interactive and scene.update throws on the locked node. The control should be disabled while Start is locked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx
- size: line
- cause: slider and setter ignore the box lock
- confidence: sure

## Resizing a box leaves its label in the original layout rectangle
- where: apps/guide-stoat/src/steps/27-clipboard/document.ts:44 (label)
- scenario: Resize Start from the right edge from 120 to 60 world units. The box shrinks while its label still centers in a 120-unit text rectangle, so the label is centered at the new right edge. The label should remain centered in the resized box. The Add box label in edits.ts has the same fixed pose.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/27-clipboard/edits.ts, apps/guide-stoat/src/steps/27-clipboard/BoxInsert.tsx
- size: design
- cause: box and label dimensions are independent stored poses
- confidence: sure

## Start's color slider reports blue for a gradient
- where: apps/guide-stoat/src/steps/27-clipboard/edits.ts:72 (colorIndexOf)
- scenario: Run Recolor until Start receives the original Done gradient. colorIndexOf returns -1, which the slider turns into index zero and announces as the blue swatch. The field should report that no palette color matches the fill.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx
- size: function
- cause: unmatched palette index displayed as the first color
- confidence: sure

## An earlier Open can overwrite a later Open
- where: apps/guide-stoat/src/steps/27-clipboard/file.ts:30 (openFromFile)
- scenario: Open a large Stoat file containing pasted images, then open a small file while the first file's text is still being read. The picker frees its guard as soon as a file is chosen. If the small file finishes reading first, it loads first and is then replaced by the earlier request, along with its history and status.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/27-clipboard/commands.ts
- size: function
- cause: concurrent opens commit in file-read completion order
- confidence: sure

## Files read

apps/guide-stoat/src/steps/27-clipboard/clipboard.ts
apps/guide-stoat/src/steps/27-clipboard/commands.ts
apps/guide-stoat/src/steps/27-clipboard/connect.ts
apps/guide-stoat/src/steps/27-clipboard/document.ts
apps/guide-stoat/src/steps/27-clipboard/drawBox.ts
apps/guide-stoat/src/steps/27-clipboard/edits.ts
apps/guide-stoat/src/steps/27-clipboard/file.ts
apps/guide-stoat/src/steps/27-clipboard/fonts.ts
apps/guide-stoat/src/steps/27-clipboard/handle.ts
apps/guide-stoat/src/steps/27-clipboard/label.ts
apps/guide-stoat/src/steps/27-clipboard/lane.ts
apps/guide-stoat/src/steps/27-clipboard/link.ts
apps/guide-stoat/src/steps/27-clipboard/menus.ts
apps/guide-stoat/src/steps/27-clipboard/pages.ts
apps/guide-stoat/src/steps/27-clipboard/paint.ts
apps/guide-stoat/src/steps/27-clipboard/prefs.ts
apps/guide-stoat/src/steps/27-clipboard/preset.ts
apps/guide-stoat/src/steps/27-clipboard/properties.ts
apps/guide-stoat/src/steps/27-clipboard/rulers.ts
apps/guide-stoat/src/steps/27-clipboard/stencilDrop.ts
apps/guide-stoat/src/steps/27-clipboard/stencilHandler.ts
apps/guide-stoat/src/steps/27-clipboard/stencils.ts
apps/guide-stoat/src/steps/27-clipboard/tools.ts
<!-- done: 9 findings, files read: 23 -->
