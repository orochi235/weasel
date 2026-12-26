## Resizing a box leaves its label at the old center
- where: apps/guide-stoat/src/steps/23-containers/document.ts:39 (label)
- scenario: Resize Start from 120 to 240 world units wide using its right-edge handle. Its label is still centered 60 units from the left edge, while the box center is now 120 units from that edge. Added and drawn boxes also keep the label dimensions set at creation.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/drawBox.ts, apps/guide-stoat/src/steps/23-containers/edits.ts, apps/guide-stoat/src/steps/23-containers/BoxInsert.tsx
- size: design
- cause: label bounds set independently of parent size
- confidence: sure

## Releasing a connector over its source can link to a covered box
- where: apps/guide-stoat/src/steps/23-containers/connect.ts:54 (boxAt)
- scenario: Move Start so it partially covers another box, bring Start to the front, and drag Start's handle back into that overlap with snapping suspended. The picker excludes Start before the first hit, so the release links to the box behind the visible source. A release on the source should leave no link.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: source excluded before determining the topmost box
- confidence: sure

## Connecting to a box can fail when a guide snaps the release just outside it
- where: apps/guide-stoat/src/steps/23-containers/connect.ts:88 (connectAction)
- scenario: Drag a connection from Start and release several pixels inside Work's edge with a ruler guide several pixels outside that edge. When the guide wins, the action picks only at the snapped point and creates nothing, though the pointer was released over Work as the action describes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: target selection uses only the snapped point
- confidence: sure

## A connector can snap to the center of a box it cannot link to
- where: apps/guide-stoat/src/steps/23-containers/connect.ts:68 (connectAction)
- scenario: Cover Work's center with another box whose center lies outside snap reach, then drag from Start near Work's center. The shared center source can show Work's center snap mark, but release picks the covering box and the committed endpoint jumps to that box's center.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/19-snapping/centers.ts
- size: function
- cause: snap candidate collection ignores drop hit order
- confidence: sure

## Shift leaves the connector preview unconstrained
- where: apps/guide-stoat/src/steps/23-containers/connect.ts:67 (connectAction)
- scenario: Hold Shift while dragging a connector diagonally across empty space. The preview follows the raw angle because the point session receives no constraint. The action advertises Shift constraint, and the snap resolver returns the whole plane when `constrain` is absent.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing point-session constraint
- confidence: sure

## A connection in progress can attach to a replacement with the same source ID
- where: apps/guide-stoat/src/steps/23-containers/connect.ts:75 (source)
- scenario: Choose a saved Stoat file and start dragging from Start's handle before the asynchronous file read finishes. The load reconstructs Start with the same ID but a new incarnation. The drag's source lookup accepts the replacement, so releasing over Work can add a link to the newly opened document from a press made on the previous document.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: captured ID checked without node incarnation
- confidence: likely

## Page navigation can fit a hidden page and stop on empty paper space
- where: apps/guide-stoat/src/steps/23-containers/commands.ts:66 (show)
- scenario: Hide Page 2 with the page visibility checkbox while viewing Page 1, then invoke Next page. The command fits Page 2's rectangle even though its paper, caption, and content are hidden. Fit page then continues to target that hidden rectangle because the overlap query reads all pages.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/Stoat.tsx, apps/guide-stoat/src/steps/23-containers/pages.ts
- size: function
- cause: view commands use the unfiltered page list
- confidence: sure

## Fit page and Next page stay enabled after opening a pageless Stoat file
- where: apps/guide-stoat/src/steps/23-containers/commands.ts:97 (commandsOf)
- scenario: Save a document in chapter 11 and open the resulting stoat.json in chapter 23. It has no page run. Fit page and Next page remain enabled but silently return the unchanged view. The commands should be unavailable until the document has a page to navigate to.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing availability predicates for page navigation
- confidence: sure

## Fit page can use the canvas width from before a resize
- where: apps/guide-stoat/src/steps/23-containers/commands.ts:33 (sizeOf)
- scenario: Narrow the sidebar's containing frame and invoke Fit page before the canvas's resize observation updates its dimensions. The old positive surface width wins over the element's current layout width, so the command can crop or miscenter the page in the resized stage. The fit is never recomputed once the new dimensions arrive.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stale measured dimensions preferred for a synchronous fit
- confidence: sure

## Add box inserts unseen boxes into a hidden lane
- where: apps/guide-stoat/src/steps/23-containers/edits.ts:38 (canAddBox)
- scenario: Hide Page 1 using its visibility checkbox and press B. Add box still finds its hidden lane in render order, passes the lock and capacity checks, and records an invisible new box. Repeating B fills the lane even though none of the inserted boxes appear.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lane availability ignores inherited visibility
- confidence: sure

## Opening a document keeps the previous document's ruler guides active
- where: apps/guide-stoat/src/steps/23-containers/file.ts:37 (openFromFile)
- scenario: Save Stoat, drag a guide off a ruler, then open the saved file. Loading replaces the scene and clears its history, but the existing guide store still draws and snaps to the guide. Chapter 19 specifies that opening clears guides outside history, so the earlier guide should be gone.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/commands.ts, apps/guide-stoat/src/steps/23-containers/rulers.ts, apps/guide-stoat/src/steps/23-containers/Stoat.tsx
- size: function
- cause: scene replacement leaves the separate guide store intact
- confidence: sure

## Transparent rounded corners still intercept box picks
- where: apps/guide-stoat/src/steps/23-containers/drawBox.ts:21 (BOX_PAINTER)
- scenario: Overlay the corner of one box on another and zoom in. Clicking inside the top box's rectangular bounds but outside its rounded ink selects the top box. Without a silhouette, the point picker accepts the pose box after its coarse check, even where the lower box is the visible target.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rounded paint path has no matching pick silhouette
- confidence: sure

## Files read

apps/guide-stoat/src/steps/23-containers/commands.ts
apps/guide-stoat/src/steps/23-containers/connect.ts
apps/guide-stoat/src/steps/23-containers/document.ts
apps/guide-stoat/src/steps/23-containers/drawBox.ts
apps/guide-stoat/src/steps/23-containers/edits.ts
apps/guide-stoat/src/steps/23-containers/file.ts
apps/guide-stoat/src/steps/23-containers/lane.ts
apps/guide-stoat/src/steps/23-containers/menus.ts
apps/guide-stoat/src/steps/23-containers/model.ts
apps/guide-stoat/src/steps/23-containers/pages.ts
apps/guide-stoat/src/steps/23-containers/paint.ts
apps/guide-stoat/src/steps/23-containers/paper.ts
apps/guide-stoat/src/steps/23-containers/preset.ts
apps/guide-stoat/src/steps/23-containers/properties.ts
apps/guide-stoat/src/steps/23-containers/rulers.ts
apps/guide-stoat/src/steps/23-containers/sideFit.ts
<!-- done: 12 findings, files read: 16 -->
