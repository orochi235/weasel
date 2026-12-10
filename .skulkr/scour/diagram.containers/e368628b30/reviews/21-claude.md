## Title double-click ignores a region's layout-fallback header, so a headerless-trait region's title cannot be edited
- where: packages/diagram/src/containers/containerTitle.ts:33 (regionHeaderAt)
- scenario: a container whose trait carries no `header` but whose layout is `diagramContainerLayout({ header: CONTAINER_HEADER })` (the case `headedBy`/`regionHeaderOf` exist for; its title is laid out in the 28px top strip). A double-click on that strip: `headerBox(box, trait.header)` gets `undefined`, returns null, and the action reports NotApplicable, so the title is never offered for editing. It should test `regionHeaderOf(node)`, which trait.ts says every reader of a region's header outside its layout uses.
- evidence: read
- severity: medium
- fix: packages/diagram/src/containers/containerTitle.ts
- size: line
- cause: reads `trait.header` instead of `regionHeaderOf`
- confidence: likely

## An insert's drop parent treats a headerless-trait region's header strip as body
- where: packages/diagram/src/containers/canDropInto.ts:96 (diagramDropParentAt)
- scenario: the same region as above (no trait header, layout falls back to a header). An insert at a point in its header strip: `bodyBox(world, trait.header)` is the whole box, so the region is picked as the parent and the new shape lands over the title. The layout's own `dropRegion` (via `layoutHeaderOf`) excludes the header, so the move-drop and insert paths answer "is this point in the body" two different ways. It should use `regionHeaderOf(node)`.
- evidence: read
- severity: low
- fix: packages/diagram/src/containers/canDropInto.ts
- size: line
- cause: reads `trait.header` instead of `regionHeaderOf`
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

<!-- done: 2 findings, files read: 12 -->
