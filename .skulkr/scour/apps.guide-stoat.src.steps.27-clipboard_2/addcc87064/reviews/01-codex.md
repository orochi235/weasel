## Recolor attempts to write locked boxes
- where: apps/guide-stoat/src/steps/27-clipboard/edits.ts:60 (recolor)
- scenario: Open a Stoat document with a locked box or a box in a locked group, then choose Edit → Recolor. The fill rotation includes that box and the scene's lock guard rejects its data write. Earlier boxes in paint order can already have changed. The command should respect the lock and apply a complete recolor to the eligible boxes, or refuse before writing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fill rotation ignores effective locks
- confidence: sure

## Add box remains enabled for a locked lane
- where: apps/guide-stoat/src/steps/27-clipboard/edits.ts:35 (canAddBox)
- scenario: Open a Stoat document with a locked lane that has a free slot. Add box is enabled, but invoking it calls scene.add with the locked lane as parent and the scene throws. The availability check should report that the lane is locked.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: eligibility checks capacity only
- confidence: sure

## The 100% command jumps back to the document origin
- where: apps/guide-stoat/src/steps/27-clipboard/commands.ts:76 (commandsOf)
- scenario: Fit the second page with Next page, then choose View → 100%. The command installs HOME_VIEW, resetting pan and showing the first page. Changing magnification to 100% should keep the current subject in view.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: replacing the whole view to change zoom
- confidence: sure

## Overlapping boxes reverse the link's arrow
- where: apps/guide-stoat/src/steps/27-clipboard/link.ts:34 (endsOf)
- scenario: Connect two 120-unit-wide boxes on the same horizontal centerline, then move the target until its center is 100 units to the right of the source. Neither center is inside the other box, so both intersections are accepted. The line starts 60 units right of the source center and ends 40 units right of it, pointing left through the overlap. There is no exterior segment between the boxes in this state, so the link should be suppressed until one opens up.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endpoint intersections are checked independently without checking their order
- confidence: sure

## Removing a lane box can duplicate the next box's label
- where: apps/guide-stoat/src/steps/27-clipboard/edits.ts:43 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, then choose Add box again. The count drops to one and the next label is Box 2, which is already in the lane. A generated name should distinguish the newly added box from the existing one.
- evidence: read
- severity: low
- fix:
- size: function
- cause: using current population as a sequence number
- confidence: sure

## Modified clicks on connection handles are claimed without a handler
- where: apps/guide-stoat/src/steps/27-clipboard/connect.ts:116 (connectContribution)
- scenario: Hold Shift while pressing a connection handle, then release without moving. The handle claims the press, the drag threshold is never crossed, and the only click binding accepts no modifiers. The dispatcher drops the claimed click with the development warning the grab action is meant to prevent.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unrestricted pointer claim paired with an unmodified-only click binding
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

<!-- done: 6 findings, files read: 23 -->
