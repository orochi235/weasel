## Shift does not constrain a connection drag
- where: apps/guide-stoat/src/steps/31-themes/connect.ts:75 (connectAction)
- scenario: Hold Shift and drag a connection handle through empty space at an off-axis angle. The preview follows the same unrestricted pointer path as an unmodified drag, even though the action declares Shift as its constrain modifier. The snap request supplies no constraint, so inputFlat returns the full plane even with the constrain role held.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: missing snap request constraint
- confidence: sure

## Next Page can focus a page whose paper and contents are hidden
- where: apps/guide-stoat/src/steps/31-themes/Stoat.tsx:185 (StoatEditor)
- scenario: With at least two pages, hide the next page in Paint order, then choose View > Next Page from the first visible page. The editor passes every placed page to useCommands, so adjacentPage selects the hidden page and the canvas fits an empty workspace region. Navigation should advance among shown pages.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: page navigation uses the unfiltered page list
- confidence: sure

## A missed pointer release can link the box the mouse returns over
- where: apps/guide-stoat/src/steps/31-themes/connect.ts:92 (connectAction.onEnd)
- scenario: Drag a connection away from any target, release outside the browser without the document receiving pointerup, and return over Work with no button down. The dispatcher marks its recovered release unseenRelease and supplies the reentry coordinates. The action samples them as a fresh drop and connects to Work even though the preview never landed there. It should preserve the last observed drag endpoint for a recovered release.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: synthesized release coordinates treated as a drop point
- confidence: sure

## Releasing outside the canvas can connect to a box clipped by the viewport
- where: apps/guide-stoat/src/steps/31-themes/connect.ts:93 (connectAction.onEnd)
- scenario: Zoom and pan so the source handle is visible and a target box lies just beyond the canvas's right edge. With Ctrl held to remove snapping from the scenario, drag the handle and release in the adjacent UI at the projected position of the offscreen box. The originating canvas keeps the drag, and its world-space picker can return that box without checking the canvas rectangle. The resulting link targets a box the release never landed on in the canvas.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/Stoat.tsx
- size: function
- cause: drop pick has no viewport containment check
- confidence: likely

## Files read

apps/guide-stoat/src/steps/31-themes/Stoat.tsx
apps/guide-stoat/src/steps/31-themes/StoatMenuBar.tsx
apps/guide-stoat/src/steps/31-themes/connect.ts
apps/guide-stoat/src/steps/31-themes/cursors.ts

<!-- done: 4 findings, files read: 4 -->
