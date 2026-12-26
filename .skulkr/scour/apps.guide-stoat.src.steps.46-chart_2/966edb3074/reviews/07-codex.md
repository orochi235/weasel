## Connect can snap to one box and link to a different box
- where: apps/guide-stoat/src/steps/46-chart/connect.ts:75 (connectAction)
- scenario: Overlap two boxes so the front box covers the rear box's center but their centers differ. Drag a connector near the rear center. The snap source can show the rear center's mark, but releasing there picks the front box. The source should only offer centers whose box the drop will pick.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/connect.ts
- size: line
- cause: center snap source ignores drop picking
- confidence: sure

## Shift does not constrain the connector drag
- where: apps/guide-stoat/src/steps/46-chart/connect.ts:73 (connectAction)
- scenario: Hold Shift and drag a connection handle diagonally in open space. The action advertises Shift as a constraint, but the preview still follows the unrestricted pointer because the snap request specifies no constraint.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/46-chart/connect.ts
- size: line
- cause: missing snap constraint
- confidence: sure

## A connector drag can attach to a replacement box with the source's ID
- where: apps/guide-stoat/src/steps/46-chart/connect.ts:91 (connectAction)
- scenario: Start a drag from Start, then replace the scene in place with New or Open while the gesture remains active. Releasing over a box can write a link from the replacement's Start, even though the drag began on the old document's Start. The release should verify the source is still the node that was pressed.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/connect.ts
- size: function
- cause: source ID captured without incarnation
- confidence: likely

## Affine-transformed boxes have misplaced connector endpoints
- where: apps/guide-stoat/src/steps/46-chart/link.ts:33 (edgeToward)
- scenario: Link a box inside a group, rotate the member, then resize the group non-uniformly so the member's shown pose carries an affine transform. The box painter uses the full pose frame, while the link intersection uses rotation alone. The arrow can stop inside the box or leave a gap.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/link.ts
- size: function
- cause: intersection ignores the affine pose frame
- confidence: sure

## A link's derived pose falls back to the origin when connected boxes overlap
- where: apps/guide-stoat/src/steps/46-chart/link.ts:62 (linkPose)
- scenario: Connect two boxes away from the origin, then move one through the other. Their path correctly disappears while they overlap, but the derived pose falls back to the stored zero rect at the link's parent origin. Pose consumers such as the selection frame then locate the link away from its endpoints.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/46-chart/link.ts
- size: function
- cause: path visibility also controls pose fallback
- confidence: sure

## The low-detail painter can erase a filled box with a transparent outline
- where: apps/guide-stoat/src/steps/46-chart/drawBox.ts:74 (BOX_PAINTER)
- scenario: Open a Stoat document with an opaque box fill and a transparent positive-width stroke. Zoom out past the 12-device-pixel threshold. The block rung uses the transparent stroke as its entire fill, so the box vanishes even though its body has visible paint.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/drawBox.ts
- size: function
- cause: stroke visibility ignores paint alpha
- confidence: sure

## Add box can insert into a hidden lane
- where: apps/guide-stoat/src/steps/46-chart/edits.ts:36 (laneOf)
- scenario: Open a document whose first lane is hidden, for example by its ancestor's visibility, and run Add box. The lookup still chooses it, so the command creates an invisible box and uses one of its slots. A hidden lane should be skipped, with the command disabled if there is no visible lane.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/edits.ts
- size: function
- cause: lane lookup ignores effective visibility
- confidence: sure

## A guide can pull a connector release off the box and discard the connection
- where: apps/guide-stoat/src/steps/46-chart/connect.ts:91 (connectAction)
- scenario: Put a ruler guide just outside a box edge. Release a connector inside the box near that edge and beyond center-snap range. A guide snap can put the computed point outside pick tolerance, so the action makes no link even though the pointer was released on the box. A miss at the snapped point should still allow the release's raw box hit.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/connect.ts
- size: line
- cause: release picks only the snapped coordinate
- confidence: sure

## A page export can download under a name from an older revision
- where: apps/guide-stoat/src/steps/46-chart/exporting.ts:67 (exportBoxes)
- scenario: Start an SVG export, then rename its page while the exporter is waiting for a picture to load. The export retries from the newer revision and uses the new page name for the SVG title, but the download name still uses the old PlacedPage captured by the command. The name should come from the same revision as the exported page.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/46-chart/exporting.ts
- size: design
- cause: file naming reads the requested page snapshot instead of the captured revision
- confidence: sure

## New can be overwritten by an earlier Open whose picker has yet to settle
- where: apps/guide-stoat/src/steps/46-chart/file.ts:43 (openFromFile)
- scenario: Start Open, return focus to the app before the picker delivers its file, and run New or Open large document. If the earlier picker then returns a file, its Open takes a fresh latest token and overwrites the newer document. New should invalidate work from that picker as well as any file read already underway.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/file.ts
- size: function
- cause: document replacement only invalidates tokens taken after file selection
- confidence: sure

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

<!-- done: 10 findings, files read: 18 -->
