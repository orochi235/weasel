## Connecting can snap from an exposed box to a different box covering its center
- where: apps/guide-stoat/src/steps/46-chart/connect.ts:75 (connectAction)
- scenario: At 100% zoom, overlap two 120-unit-wide target boxes with the upper box shifted 50 units right. Release over the lower box 12 units left of its center, on its exposed strip. The center source can pull the endpoint to the lower box's covered center, and the final pick there creates a link to the upper box. The center should only be offered if the release pick there identifies its own box.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: center source omits the drop's pick predicate
- confidence: sure

## Low-detail boxes opt out of off-screen culling
- where: apps/guide-stoat/src/steps/46-chart/drawBox.ts:68 (BOX_PAINTER)
- scenario: Open the 50,000-box document, turn off group collapse, leave off-screen culling on, and zoom out until boxes use the block rung. That rung supplies a painter without bounds. The engine treats missing bounds on a rung with its own painter as unknown, so the rectangle rung cannot be culled by its known extent even when it lies off screen.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: custom rung omits bounds
- confidence: sure

## A box can intercept a connection drop through its transparent rounded corner
- where: apps/guide-stoat/src/steps/46-chart/drawBox.ts:39 (BOX_PAINTER)
- scenario: At high zoom, overlap two boxes so an upper box's rounded corner exposes the lower box. Hold Ctrl to suspend snapping and release a connection on the exposed part inside the upper box's pose rectangle. The upper box's painter supplies no silhouette, so the picker accepts its rectangular bounds and the connection goes to the upper box instead of the visible lower box.
- evidence: read
- severity: low
- fix:
- size: function
- cause: painter omits its rounded silhouette
- confidence: sure

## A page renamed during export can download under its former name
- where: apps/guide-stoat/src/steps/46-chart/exporting.ts:67 (exportBoxes)
- scenario: Start a single-page SVG export, then rename that page with the page strip while the exporter is waiting for resources. The exporter retries after the scene revision changes and writes the renamed page's title, while the download name still comes from the original PlacedPage. Both names should come from the exported revision.
- evidence: read
- severity: low
- fix:
- size: function
- cause: download name uses the pre-capture page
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

<!-- done: 4 findings, files read: 18 -->
