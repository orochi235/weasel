## A region whose trait carries no header gets a header from its layout but none from hit-testing, drop targeting and the lane-resize title
- where: packages/diagram/src/containers/canDropInto.ts:100 (diagramDropParentAt); packages/diagram/src/containers/containerTitle.ts:34 (regionHeaderAt); packages/diagram/src/containers/containerActions.ts:107 (laneResizeFrame, placeTitle)
- scenario: a container, pool or lane node whose `data.diagram.container` has no `header` (the field is optional on `DiagramContainer`; a consumer or loaded file can write one). Its layout falls back to a header through `layoutHeaderOf` (`CONTAINER_HEADER`, `laneHeader(axis)` or `poolHeader(axis, headerSize)`), so the title is placed in a 28/32-unit strip and `dropRegion` excludes that strip. But `diagramDropParentAt` takes `bodyBox(world, trait.header)`, which is then the whole box, so an insert inside the title strip lands in the region. `regionHeaderAt` gets `headerBox(box, undefined) === null`, so a double-click on the title strip never edits the title. `laneResizeFrame` places titles with `titleInFrame(stored, trait.header)`, which is a zero-height strip at the top, so the resize preview shows the title collapsed and the commit writes it there until the layout runs again. addLane/restackLocked fall back to `poolHeader(axis)` at the default size, which disagrees with a `laneStackLayout({ headerSize })` that the layout uses. Expected: every reader resolves the header the way the region's layout does.
- evidence: read
- severity: low
- fix: packages/diagram/src/containers/trait.ts, packages/diagram/src/containers/canDropInto.ts, packages/diagram/src/containers/containerTitle.ts, packages/diagram/src/containers/containerActions.ts, packages/diagram/src/containers/containerStencils.ts
- size: function
- cause: header fallback resolved per caller, not once
- confidence: likely

## Files read
packages/diagram/src/containers/canDropInto.ts
packages/diagram/src/containers/containerActions.ts
packages/diagram/src/containers/containerLayout.ts
packages/diagram/src/containers/containerStencils.ts
packages/diagram/src/containers/containerTitle.ts
packages/diagram/src/containers/index.ts
packages/diagram/src/containers/laneBoundaryLayer.ts
packages/diagram/src/containers/laneStack.ts
packages/diagram/src/containers/layouts.ts
packages/diagram/src/containers/regionSpecs.ts
packages/diagram/src/containers/titlePose.ts
packages/diagram/src/containers/trait.ts

<!-- done: 1 findings, files read: 12 -->
