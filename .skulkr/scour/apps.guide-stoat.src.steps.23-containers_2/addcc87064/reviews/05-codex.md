## Add box stays enabled for a locked lane
- where: apps/guide-stoat/src/steps/23-containers/edits.ts:31 (canAddBox)
- scenario: Lock the empty Lane using the tree panel, then press B or click Add box. The capacity check enables the command and its insertion attempts to write under a locked parent. The command should refuse with a lock reason.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: capacity check ignores the parent lock
- confidence: likely

## The Start color slider tries to edit a locked box
- where: apps/guide-stoat/src/steps/23-containers/edits.ts:80 (setBoxColor)
- scenario: Lock Start in the tree panel and move the Start color slider. The callback still calls scene.update for Start and the scene's lock guard throws. The slider should be unavailable while Start is locked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/Stoat.tsx
- size: function
- cause: direct color edit checks role only
- confidence: sure

## Drawing an unrelated box advances the Add box sequence
- where: apps/guide-stoat/src/steps/23-containers/edits.ts:21 (addedBoxesOf)
- scenario: Draw one box with the Box tool on the second page, then invoke Add box for the first time. The new lane box is called Box 2 and gets the second slot palette entry because the drawn box is counted. The first Add box insertion should use the first name and palette entry.
- evidence: read
- severity: low
- fix:
- size: design
- cause: non-seed box treated as command-created
- confidence: sure

## Duplicating a box can put five boxes in a four-slot lane
- where: apps/guide-stoat/src/steps/23-containers/lane.ts:8 (LANE_LAYOUT)
- scenario: Fill the lane with four boxes, select one, and click Duplicate. Duplicate inserts a copy under the same parent without consulting the move-only LaneDrops dependency. The layout returns five slots and packs five boxes into the lane, although Add box and dropping a fifth box both refuse.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: capacity enforced at individual entry points instead of the layout
- confidence: sure

## Recolor fails when one box is locked
- where: apps/guide-stoat/src/steps/23-containers/edits.ts:60 (recolor)
- scenario: Lock Work in the tree panel and choose Edit → Recolor. The command stays enabled and submits a setData operation for Work along with those for the unlocked boxes. The scene's update guard refuses the locked write. Recolor should skip locked boxes or report that the rotation is unavailable.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/commands.ts
- size: function
- cause: unconditional fill rotation includes locked nodes
- confidence: sure

## Move group and Turn group can target a non-group after opening a document
- where: apps/guide-stoat/src/steps/23-containers/commands.ts:44 (canPoseGroup)
- scenario: Open a valid scene document produced using the kit's document codec with an unlocked mark whose ID is group. The two Arrange commands enable and move or rotate that mark. They should require a group at that ID.
- evidence: read
- severity: low
- fix:
- size: line
- cause: existence check substitutes for node-kind check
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
<!-- done: 6 findings, files read: 18 -->
