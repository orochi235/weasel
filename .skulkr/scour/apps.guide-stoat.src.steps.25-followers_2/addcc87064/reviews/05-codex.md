## A foreign scene document can replace Stoat's document before its data is checked
- where: apps/guide-stoat/src/steps/25-followers/file.ts:29 (openFromFile)
- scenario: Open a Weasel scene document containing a mark with data { role: "box" } and no fill or stroke. The generic decoder checks the snapshot structure and casts the data, so Open installs it successfully. Stoat then routes the mark to its box painter and style controls, which expect a fill and stroke. Open should refuse incompatible node data before replacing the current document.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/file.ts
- size: function
- cause: unchecked application data cast at the file boundary
- confidence: sure

## A slower Open can overwrite the result of a later Open
- where: apps/guide-stoat/src/steps/25-followers/file.ts:29 (openFromFile)
- scenario: Select a large saved document, then open a small one while the first File.text() is pending. The picker releases its guard when a file is selected, so the second read can finish first. The first read can then replace both the document and its history, despite the user's later choice.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/commands.ts, apps/guide-stoat/src/steps/25-followers/file.ts
- size: function
- cause: concurrent reads commit in completion order
- confidence: sure

## Adding a box after deleting a different box can reuse a surviving label
- where: apps/guide-stoat/src/steps/25-followers/edits.ts:42 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, then add another box. The remaining count is one, so the new box is also named Box 2 and the selection list has two indistinguishable box names. Choose a number that is free among existing labels.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/25-followers/edits.ts
- size: function
- cause: live box count used as a sequence number
- confidence: sure

## An overlapping pair of boxes can make the link arrow point backwards
- where: apps/guide-stoat/src/steps/25-followers/link.ts:30 (endsOf)
- scenario: Connect two 120-wide boxes on the same row, then move the destination so its center is 80 units to the right of the source's center. Neither center lies inside the other box, but the source's right edge is now 40 units to the right of the destination's left edge. The path reverses and points left into the overlap. Suppress the path while there is no forward segment between the boundaries.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/link.ts
- size: function
- cause: independent edge intersections lack an ordering check
- confidence: sure

## Add box stays enabled when the lane is locked
- where: apps/guide-stoat/src/steps/25-followers/edits.ts:31 (canAddBox)
- scenario: Lock the lane in the Paint order list while it has a free slot, then click Add box or press B. The action is enabled by the child count, and scene.add throws because the lane is a locked parent. The action should report that the lane is locked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/edits.ts
- size: function
- cause: eligibility checks capacity only
- confidence: sure

## Locking Start leaves its color slider able to attempt a forbidden edit
- where: apps/guide-stoat/src/steps/25-followers/edits.ts:78 (setBoxColor)
- scenario: Lock Start in the Paint order list and move the permanently mounted Start's color slider. The callback calls scene.update, whose lock guard throws. The slider should be unavailable while Start is locked and the setter should refuse the edit.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/edits.ts, apps/guide-stoat/src/steps/25-followers/Stoat.tsx
- size: function
- cause: color edit checks the node role only
- confidence: sure

## One locked box silently prevents recoloring every box
- where: apps/guide-stoat/src/steps/25-followers/edits.ts:58 (recolor)
- scenario: Lock Work in the Paint order list and choose Recolor. Its setData op hits the scene lock guard, so the batch rolls back and the command gives no feedback. The command should either rotate colors among eligible boxes or report why it cannot run.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/edits.ts, apps/guide-stoat/src/steps/25-followers/commands.ts
- size: function
- cause: unconditional batch includes locked targets
- confidence: sure

## A hidden box still attracts a connection drag
- where: apps/guide-stoat/src/steps/25-followers/centers.ts:17 (BOX_CENTERS.collect)
- scenario: Hide Work in the Paint order list, then drag Start's connection handle within 24 screen pixels of Work's former center. The visibility-blind walk and drawnBox geometry still offer Work's center and its snap mark, although there is no visible target there and the release picker cannot pick Work. Hidden boxes should offer no snap point.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/centers.ts
- size: line
- cause: visibility-blind candidates
- confidence: sure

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
