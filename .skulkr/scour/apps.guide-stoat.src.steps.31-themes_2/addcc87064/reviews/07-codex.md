## Hidden pages keep their captions
- where: apps/guide-stoat/src/steps/31-themes/Stoat.tsx:189 (StoatEditor)
- scenario: Hide a page from the Order tab. Its white paper disappears, but its caption stays over the workspace because `scene.isHidden` expects a node ID and receives the node object. This also fails the declared TypeScript signature. Use the same shown-page list as the paper layer.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: node passed to an ID lookup
- confidence: sure

## Next page can navigate to a hidden page
- where: apps/guide-stoat/src/steps/31-themes/Stoat.tsx:185 (StoatEditor)
- scenario: Hide the second page in the Order tab, then choose View → Next page from the first. The command receives every placed page and centers the camera on the now-empty second page. Page navigation should cycle through the shown pages.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: navigation receives the unfiltered page run
- confidence: sure

## Shift does not constrain a connection drag
- where: apps/guide-stoat/src/steps/31-themes/connect.ts:76 (connectAction)
- scenario: Drag a connection handle diagonally across empty space and hold Shift. The endpoint still follows the unrestricted pointer because the point snap request supplies no constraint. The action declares Shift as its constrain modifier, so the preview and release should follow the constrained direction.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: missing snap constraint
- confidence: sure

## A connection can commit after its source box has been replaced
- where: apps/guide-stoat/src/steps/31-themes/connect.ts:91 (connectAction.onEnd)
- scenario: Let an asynchronous Open finish during a connection drag. If the loaded document has reused the pressed box's ID, releasing over a box creates a link from the replacement. If the source ID is absent, the action can still add a link with a missing endpoint. The gesture should stop when the box it started on is replaced or removed.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: captured source ID is used without checking its incarnation
- confidence: likely

## A ruler guide can prevent a drop over a box from creating a link
- where: apps/guide-stoat/src/steps/31-themes/connect.ts:93 (connectAction.onEnd)
- scenario: Place a ruler guide just outside a target box's edge, then release inside the edge while the pointer is within guide reach and far from the target center. The guide pulls the preview endpoint outside the box and the release adds nothing. For an unconstrained drag the release should still accept the box directly under the pointer when snapping landed on no box.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: release only checks the snapped endpoint
- confidence: sure

## Releasing on the source can link a box underneath it
- where: apps/guide-stoat/src/steps/31-themes/connect.ts:65 (connectAction.start)
- scenario: Overlap two boxes, select the upper one, then drag its connection handle back onto the overlapping part of that same box with Ctrl held to suspend snapping. The picker excludes the source before resolving the topmost box, so the release creates a link to the covered box. Releasing on the source should create no link. The unexpected link becomes visible when the boxes are moved apart.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: source excluded before resolving the topmost box
- confidence: sure

## Files read

apps/guide-stoat/src/steps/31-themes/Stoat.tsx
apps/guide-stoat/src/steps/31-themes/StoatMenuBar.tsx
apps/guide-stoat/src/steps/31-themes/connect.ts
apps/guide-stoat/src/steps/31-themes/cursors.ts

<!-- done: 6 findings, files read: 4 -->
