## Header hit tests read the trait's header only, not the layout's fallback header that `regionHeaderOf` answers
- where: packages/diagram/src/containers/containerTitle.ts:33 (regionHeaderAt); packages/diagram/src/containers/canDropInto.ts:97 (diagramDropParentAt)
- scenario: a region whose `data.diagram.container` carries no `header`, laid out by a registered layout (e.g. `CONTAINER_LAYOUTS['diagram:container']`, marked by `headedBy` with a 28px top header). The layout places its title in a 28px header and `laneResizeFrame`/`addLane`/`restackLocked` all read that header through `regionHeaderOf`. But `regionHeaderAt` calls `headerBox(box, trait.header)`, which is null, so a double-click on the drawn title strip never edits the title. `diagramDropParentAt` calls `bodyBox(world, trait.header)`, which is the whole box, so an insert in the header strip lands inside the region. The header should be answered once: `trait.ts`'s doc says "Every reader of a region's header outside its layout asks here" (`regionHeaderOf`).
- evidence: read
- severity: low
- fix: packages/diagram/src/containers/containerTitle.ts, packages/diagram/src/containers/canDropInto.ts
- size: line
- cause: header read from the trait instead of `regionHeaderOf`
- confidence: sure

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
