## Shift does not constrain a connection drag
- where: apps/guide-stoat/src/steps/31-themes/connect.ts:75 (connectAction.invoker.start)
- scenario: Select a box and Shift-drag its handle at an arbitrary angle in empty workspace. The action forwards the constrain modifier but its point snap request supplies no constraint, so the preview still follows the arbitrary angle instead of holding the line to a constrained direction as advertised.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: missing point constraint in snap request
- confidence: sure

## A connection can land on a box covered by its source
- where: apps/guide-stoat/src/steps/31-themes/connect.ts:65 (boxAt)
- scenario: Partially overlap two boxes, with the source painted above the other, then drag from its handle and Ctrl-release in the overlap. The picker excludes the source before looking for a box, so it makes a link to the covered box even though the only box visible at the release point is the source. Releasing on the source should leave the scene unchanged.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: source excluded before testing the topmost box
- confidence: sure

## A nearby guide can prevent a connection dropped on a box
- where: apps/guide-stoat/src/steps/31-themes/connect.ts:93 (connectAction.invoker.start)
- scenario: Place a ruler guide just outside a target box. With snapping on, release inside the box near that edge, within guide reach and away from its center. The line snaps onto the guide. The action only picks at that snapped point, so it silently creates no link even though the pointer was released on the intended box.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: drop only checks the snapped point
- confidence: sure

## An in-flight connection can outlive the box it started from
- where: apps/guide-stoat/src/steps/31-themes/connect.ts:89 (connectAction.invoker.start)
- scenario: Draw a new box and begin a connection from it. While holding the drag, use a second pointer to jump to the prior entry in the sidebar History panel, removing the box. The connection still draws from the cached center, and releasing over another box sends the removed source ID to addLink. The drag should stop showing a connection and commit no link once its source has gone.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: captured source ID and center are never revalidated
- confidence: likely

## Ruler guides are ignored when editing in the overview
- where: apps/guide-stoat/src/steps/31-themes/Stoat.tsx:279 (StoatEditor)
- scenario: Drag a guide out of the main canvas's ruler, leave Snap on, and move a box near that guide with the overview's Select tool. The overview neither draws the guide nor snaps to it, although the same edit in the main canvas does both and the shared Snap preference advertises guide snapping.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: guides preset installed only on the main canvas
- confidence: sure

## Files read

apps/guide-stoat/src/steps/31-themes/Stoat.tsx
apps/guide-stoat/src/steps/31-themes/StoatMenuBar.tsx
apps/guide-stoat/src/steps/31-themes/connect.ts
apps/guide-stoat/src/steps/31-themes/cursors.ts

<!-- done: 5 findings, files read: 4 -->
