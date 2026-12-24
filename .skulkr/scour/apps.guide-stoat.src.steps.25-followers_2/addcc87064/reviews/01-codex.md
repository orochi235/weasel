## A link reverses direction when its boxes partly overlap
- where: apps/guide-stoat/src/steps/25-followers/link.ts:33 (endsOf)
- scenario: Connect two 120-by-80 boxes and move them onto the same horizontal line with their centers 100 units apart. With the centers at x=0 and x=100, the source edge is x=60 and the target edge is x=40. The arrow points back toward the source through the overlap. The link should disappear when there is no segment between the facing boundaries.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/link.ts
- size: line
- cause: independent endpoint tests miss crossed endpoints
- confidence: sure

## Rounded corners leave connector endpoints visibly detached
- where: apps/guide-stoat/src/steps/25-followers/link.ts:23 (edgeToward)
- scenario: Draw and connect two equal boxes on a diagonal that goes from center through corner. The line terminates at the square bounds' corner, outside the visible rounded shape, so the incoming arrow stops short of the box. It should meet the same outline that BOX_PAINTER draws.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/25-followers/drawBox.ts
- size: function
- cause: rectangular intersection for a rounded outline
- confidence: sure

## Deleting an earlier added box causes duplicate visible labels
- where: apps/guide-stoat/src/steps/25-followers/edits.ts:42 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, then add another box. One non-opening box remains, so the new box is also labeled Box 2. The generated name should distinguish the boxes still in the document.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/25-followers/edits.ts
- size: function
- cause: live box count used as a label sequence
- confidence: sure

## Add box stays enabled for a locked lane and throws when invoked
- where: apps/guide-stoat/src/steps/25-followers/edits.ts:31 (canAddBox)
- scenario: Lock the empty lane from its tree row and invoke Add box. The capacity check returns true, then addBox tries to add a child under the locked lane, which Scene.add rejects with an exception. The action should refuse with a lock reason.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/edits.ts
- size: function
- cause: availability checks capacity without checking editability
- confidence: sure

## A single locked box makes Recolor fail for the whole document
- where: apps/guide-stoat/src/steps/25-followers/edits.ts:59 (recolor)
- scenario: Lock Work from its tree row and choose Edit → Recolor. The command still offers a batch that writes Work. The scene throws on the locked write and rolls back the other changes. Recolor should either exclude locked boxes from the cycle or refuse before offering that batch.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/commands.ts
- size: function
- cause: recolor builds writes for locked nodes
- confidence: sure

## The Start color slider tries to repaint a locked Start
- where: apps/guide-stoat/src/steps/25-followers/edits.ts:78 (setBoxColor)
- scenario: Lock Start from its tree row, then move the Start's color slider. Its input handler calls setBoxColor, which checks the box's role and attempts an update that throws on the lock. The slider should refuse the edit.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/Stoat.tsx
- size: line
- cause: direct color edit ignores the scene lock
- confidence: sure

## A hidden box remains a connection snap target
- where: apps/guide-stoat/src/steps/25-followers/centers.ts:16 (BOX_CENTERS.collect)
- scenario: Hide Work from its tree row and drag a connection from Start toward Work's old center. Render order still includes Work and drawnBox still computes bounds for its pose, so the end and center mark can snap onto empty canvas. The release pick rejects the hidden box. Only boxes eligible for the drop should be offered as center targets.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/centers.ts
- size: line
- cause: structural render order used without visibility filtering
- confidence: sure

## Resizing a box leaves its label centered on the old bounds
- where: apps/guide-stoat/src/steps/25-followers/document.ts:40 (label)
- scenario: Select Start and drag its right edge outward by 100 units. The label uses its original 120-by-80 pose, and resize holds the child content in place, so the text stays at the old center while the box's center shifts 50 units right. The label should follow the box's center.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/edits.ts, apps/guide-stoat/src/steps/25-followers/BoxInsert.tsx
- size: design
- cause: label stores independent fixed bounds
- confidence: sure

## An earlier Open can overwrite a later Open
- where: apps/guide-stoat/src/steps/25-followers/commands.ts:60 (commandsOf)
- scenario: Open a large saved document, then open a small one while the first file is still being read. Each invocation independently loads its scene and reports completion. If the small read completes first, the earlier selection then replaces it and its history. The most recent Open should own the resulting document and status.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/file.ts
- size: function
- cause: outstanding file reads have no supersession check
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

<!-- done: 9 findings, files read: 18 -->
