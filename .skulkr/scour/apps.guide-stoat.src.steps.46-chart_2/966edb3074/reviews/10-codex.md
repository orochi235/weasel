## Shift does not constrain a connection drag
- where: apps/guide-stoat/src/steps/46-chart/connect.ts:73 (connectAction)
- scenario: Drag a connection handle diagonally while holding Shift. The action forwards the constrain modifier but starts the point session without an angular constraint, so the preview can run at any angle instead of stepping by 15 degrees as in Chapter 36.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/connect.ts
- size: line
- cause: omitted point-session constraint
- confidence: sure

## A guide snap can discard a drop made inside a box
- where: apps/guide-stoat/src/steps/46-chart/connect.ts:91 (connectAction)
- scenario: Release near the edge of a target box with a ruler guide just outside that edge. The guide pulls the endpoint outside the box and the action creates no link even though the pointer was inside the target. Chapter 36 checks the pointer as a fallback for unconstrained drags.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/connect.ts
- size: line
- cause: release picks only at the snapped endpoint
- confidence: sure

## Connection snapping can advertise a center whose box the release cannot pick
- where: apps/guide-stoat/src/steps/46-chart/connect.ts:75 (connectAction)
- scenario: Move one box partly over another so that it covers the lower box's center, then connect from a third box. The lower box's center still attracts the endpoint and shows a center mark, but the release at that point links the covering box. The shared boxCenters factory accepts the drop picker to keep these decisions in agreement.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/connect.ts
- size: line
- cause: center source is built without the drop picker
- confidence: sure

## Releasing over the source box can connect it to a box underneath
- where: apps/guide-stoat/src/steps/46-chart/connect.ts:63 (connectAction)
- scenario: Overlap two boxes, select the top one, and release a connection from its handle over the overlap with snapping suspended. The source is excluded before hit testing, so the covered box receives a link even though the visible box under the pointer is the source and the gesture should make no link.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/connect.ts
- size: function
- cause: source filtered before determining the topmost box
- confidence: sure

## An in-progress connection can survive the removal or replacement of its source
- where: apps/guide-stoat/src/steps/46-chart/connect.ts:89 (connectAction)
- scenario: Start a connection from an added box, undo the box's insertion while holding the drag, and release over a surviving box. The action still adds an undo entry with a missing source and no visible link. If a document replacement reused the source id, the action can instead connect a different box. Chapter 36 checks the source incarnation before drawing or committing.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/connect.ts
- size: function
- cause: source identity is captured only as a reusable id
- confidence: likely

## A connection release can throw when its follower parent is locked
- where: apps/guide-stoat/src/steps/46-chart/connect.ts:25 (addLink)
- scenario: Draw two boxes on the pasteboard, outside the page run, and lock the page run. The boxes are still independently unlocked and can be picked. A connection between them uses the page run as its follower home and calls scene.add, which throws on a locked parent. The release should end without creating a link or throwing.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/connect.ts
- size: function
- cause: missing destination lock checks before insertion
- confidence: sure

## Removing a box from a previously oversized lane can swap the remaining boxes
- where: apps/guide-stoat/src/steps/46-chart/lane.ts:13 (LANE_LAYOUT)
- scenario: Open an older saved lane with five boxes, with added-5 fourth and added-4 fifth after reordering. Delete the first box. To recover the old sequence, slots asks for the five old positions, but the arrangement supplies only four. The last two boxes both map to the fourth slot and the id tiebreak puts added-4 before added-5. The four survivors should keep their relative order.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/46-chart/lane.ts, packages/guides/src/layout/strategies/slots.ts
- size: design
- cause: capacity truncates positions used to recover the previous order
- confidence: sure

## A page rename during export can leave the download with the old name
- where: apps/guide-stoat/src/steps/46-chart/exporting.ts:67 (exportBoxes)
- scenario: Start a single-page SVG export that waits for an image or font, then rename that page from the page strip during capture. The exporter resolves the region and SVG title from the captured document revision by id, but the download name comes from the PlacedPage retained at invocation. The SVG can have the new title and the old filename.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/46-chart/exporting.ts, packages/export/src/exportPages.ts
- size: design
- cause: download name and export region read different revisions
- confidence: likely

## Files read

apps/guide-stoat/src/steps/46-chart/connect.ts
apps/guide-stoat/src/steps/46-chart/document.ts
apps/guide-stoat/src/steps/46-chart/drawBox.ts
apps/guide-stoat/src/steps/46-chart/edits.ts
apps/guide-stoat/src/steps/46-chart/exporting.ts
apps/guide-stoat/src/steps/46-chart/file.ts
apps/guide-stoat/src/steps/46-chart/lane.ts
apps/guide-stoat/src/steps/46-chart/large.ts
apps/guide-stoat/src/steps/46-chart/link.ts
apps/guide-stoat/src/steps/46-chart/menus.ts
apps/guide-stoat/src/steps/46-chart/model.ts
apps/guide-stoat/src/steps/46-chart/paint.ts
apps/guide-stoat/src/steps/46-chart/prefs.ts
apps/guide-stoat/src/steps/46-chart/preset.ts
apps/guide-stoat/src/steps/46-chart/stencilDrop.ts
apps/guide-stoat/src/steps/46-chart/stencilHandler.ts
apps/guide-stoat/src/steps/46-chart/stencils.ts
apps/guide-stoat/src/steps/46-chart/toolbars.tsx

<!-- done: 8 findings, files read: 18 -->
