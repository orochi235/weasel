## The overview's Add chart context action can insert on the wrong page
- where: apps/guide-stoat/src/steps/46-chart/menus.ts:38 (CONTEXT_MENUS)
- scenario: With the main canvas showing Page 1, right-click blank paper on Page 2 in the overview and choose Add chart. The context menu calls the same command as the Edit menu, which uses the main canvas's current page and adds the chart to Page 1. The context action should use the page where the menu opened.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/commands.ts
- size: design
- cause: shared command ignores the context menu's location
- confidence: likely

## A page rename during export can leave the old page name on the download
- where: apps/guide-stoat/src/steps/46-chart/exporting.ts:67 (exportBoxes)
- scenario: Start a single-page SVG export while fonts or images are loading, then rename that page. Export capture retries on the changed scene revision, and pageRegionsSource resolves the new name, which becomes the SVG title. fileNameOf still reads the old PlacedPage passed at the start, so the download uses a different name from the page it contains.
- evidence: read
- severity: low
- fix:
- size: function
- cause: export content and filename read different revisions
- confidence: sure

## Opening a Chapter 23 file silently loses its visible links
- where: apps/guide-stoat/src/steps/46-chart/file.ts:50 (openFromFile)
- scenario: Connect two boxes in Chapter 23, save with that chapter's Save command, and open the JSON here. The file uses the same scene-document envelope and the opening code upgrades its old labels, but leaves its links as data with from, to, and rising. This chapter's link painter path requires derivePath and a stroke. Open reports success, but the saved line has no painter and disappears.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: file migration covers old labels only
- confidence: sure

## A tall box dropped into the lane covers its title
- where: apps/guide-stoat/src/steps/46-chart/lane.ts:13 (LANE_LAYOUT)
- scenario: Draw a box 120 world units tall with the box tool and drag it into the default 120-unit-high lane. The lane accepts it, and rowSlots centers its full height on the lane's midline, putting the box's top at the lane's top. The child paints over the title strip drawn by LANE_PAINTER. The slots should reserve the header's space or refuse a box that cannot fit below it.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/46-chart/drawBox.ts
- size: design
- cause: slot layout uses the whole lane including the header
- confidence: sure

## Rounded box corners are picked as though they were filled
- where: apps/guide-stoat/src/steps/46-chart/drawBox.ts:39 (BOX_PAINTER)
- scenario: At 400% zoom, click a world unit inside both edges at Start's top-left corner, or end a connection there with snapping suspended. The point is well outside the painted rounded corner even with stroke and pointer slop. With no silhouette declared, the shape picker accepts the pose rectangle, so it selects or connects to Start through the visibly empty corner.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rounded drawing has no matching pick silhouette
- confidence: sure

## A connection can commit after its source box has disappeared
- where: apps/guide-stoat/src/steps/46-chart/connect.ts:92 (connectAction)
- scenario: Choose a large JSON file from the small document, then start pulling a connection from Start while the file is still being read. If the read completes during the drag and replaces the scene, Start is gone. Releasing over a box in the new scene still calls addLink with Start's old id, creating a history entry for a link that cannot draw. The drag should end without a scene edit once its source is gone.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release checks the destination but uses the source captured at press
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

<!-- done: 6 findings, files read: 18 -->
