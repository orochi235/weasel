## Connect can draw the arrow backward when two boxes overlap
- where: apps/guide-stoat/src/steps/25-followers/link.ts:34 (endsOf)
- scenario: Put two 120-unit-wide boxes on the same row with their centers 90 units apart, then connect the left box to the right box. Each center is outside the other box, so both intersections are accepted. The source's right edge is 60 units from its center while the target's left edge is only 30 units from that center. The line runs left and puts the arrowhead inside the source box. An overlap with no gap along the center line should suppress the connector or use a route that reaches the target in the right direction.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: edge intersections are tested independently without checking their order
- confidence: sure

## Open accepts a different app's scene as a Stoat document
- where: apps/guide-stoat/src/steps/25-followers/file.ts:29 (openFromFile)
- scenario: Choose a scene-document envelope from another guide app. The decoder checks the envelope and generic scene shape, then casts to the supplied types. A structurally valid document can replace Stoat's scene and undo history even though it uses other node data and has no Stoat lane or pages. Open should reject incompatible data before replacing the current scene.
- evidence: read
- severity: medium
- fix: packages/core/src/core/persistence/sceneDocument.ts
- size: design
- cause: unchecked application data type at decode
- confidence: sure

## Connect requires a box to be the topmost hit among non-link nodes
- where: apps/guide-stoat/src/steps/25-followers/connect.ts:62 (boxAt)
- scenario: Move a lane across an existing box so the lane overlaps one end of the box, leaving the rest exposed. Release a connection drag over the portion where the lane wins the pick. The lookup stops at the lane and discards it instead of picking the topmost box under the point as documented. The center snap and the final hit test can likewise disagree if a center falls in the covered portion.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: one best hit is checked after filtering only links and the source
- confidence: likely

## A hidden box still attracts a connection drag
- where: apps/guide-stoat/src/steps/25-followers/centers.ts:17 (BOX_CENTERS.collect)
- scenario: Hide Work in the tree and drag Start's connection toward Work's former location. Render order still includes Work, and the snap session's box lookup reads its pose without checking visibility. The connector shows a center snap in empty space, but the picker cannot complete a connection to that hidden box.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: snap collection omits effective visibility
- confidence: sure

## Locking the lane leaves Add box enabled
- where: apps/guide-stoat/src/steps/25-followers/edits.ts:31 (canAddBox)
- scenario: Lock the empty lane from its tree row and click Add box. The enabled check sees free slots and the action calls scene.add under the locked lane, which throws. The command should be disabled with a lock reason.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: availability checks capacity but omits the parent lock
- confidence: sure

## Recolor attempts to write locked boxes
- where: apps/guide-stoat/src/steps/25-followers/edits.ts:59 (recolor)
- scenario: Lock Work in the tree and choose Recolor. Work still appears in render order, so the batch includes a setData for it, which the scene rejects through its update lock guard. The action should handle locked boxes deliberately, either by refusing up front or by rotating the fills of editable boxes only.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/commands.ts
- size: function
- cause: the recolor batch includes locked nodes
- confidence: sure

## Start's color slider attempts to edit Start while it is locked
- where: apps/guide-stoat/src/steps/25-followers/edits.ts:80 (setBoxColor)
- scenario: Lock Start in the tree and move its color slider. The slider still accepts input, and setBoxColor calls scene.update on a locked node, which throws. The control should refuse the edit before invoking the guarded write.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/Stoat.tsx
- size: function
- cause: the color control checks node role but omits the effective lock
- confidence: sure

## The lane's four-box limit only applies to drag and Add box
- where: apps/guide-stoat/src/steps/25-followers/lane.ts:7 (LANE_LAYOUT)
- scenario: Fill the lane with Add box, select one of its four boxes, and use Edit → Duplicate. Duplicate copies into the original parent without consulting the drop dep, and rowSlots makes room for any count. The lane ends up with five boxes even though Add box and drag-in both report that it is full.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/edit/duplicate.ts
- size: design
- cause: capacity is checked by individual commands instead of at the layout boundary
- confidence: likely

## Files read
apps/guide-stoat/src/steps/25-followers/centers.ts
apps/guide-stoat/src/steps/25-followers/commands.ts
apps/guide-stoat/src/steps/25-followers/connect.ts
apps/guide-stoat/src/steps/25-followers/document.ts
apps/guide-stoat/src/steps/25-followers/drawBox.ts
apps/guide-stoat/src/steps/25-followers/edits.ts
apps/guide-stoat/src/steps/25-followers/file.ts
apps/guide-stoat/src/steps/25-followers/handle.ts
apps/guide-stoat/src/steps/25-followers/lane.ts
apps/guide-stoat/src/steps/25-followers/link.ts
apps/guide-stoat/src/steps/25-followers/menus.ts
apps/guide-stoat/src/steps/25-followers/pages.ts
apps/guide-stoat/src/steps/25-followers/paint.ts
apps/guide-stoat/src/steps/25-followers/prefs.ts
apps/guide-stoat/src/steps/25-followers/preset.ts
apps/guide-stoat/src/steps/25-followers/properties.ts
apps/guide-stoat/src/steps/25-followers/rulers.ts
apps/guide-stoat/src/steps/25-followers/tools.ts
<!-- done: 8 findings, files read: 18 -->
