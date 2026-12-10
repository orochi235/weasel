## diagramDropParentAt tests a region's body against the trait's header only, not the header its layout lays it out under
- where: packages/diagram/src/containers/canDropInto.ts:98 (diagramDropParentAt)
- scenario: a container, pool, or lane whose `data.diagram.container` has no `header` but whose `layout` is one of `CONTAINER_LAYOUTS` (headed by `headedBy`), as in a document saved without the header field. Its layout and `dropRegion` put members only below or beside the header, through `layoutHeaderOf` with the fallback. But `bodyBox(world, trait.header)` takes the whole box as the body, so an insert at a point in the header strip lands inside the region, where the move action's drop region would refuse it. `regionHeaderOf(node)` is documented as the one reader of a region's header outside its layout, and it returns the fallback.
- evidence: read
- severity: low
- fix: packages/diagram/src/containers/canDropInto.ts
- size: line
- cause: reads `trait.header` instead of `regionHeaderOf(node)`
- confidence: likely

## regionHeaderAt finds no header on a region whose header comes from its layout, so a double-click on it cannot edit the title
- where: packages/diagram/src/containers/containerTitle.ts:35 (regionHeaderAt)
- scenario: the same headerless-trait region as above. `headerBox(box, trait.header)` returns null, so a double-click on the header strip, where `titlePose` placed the title through the layout's fallback header, never reports the region, and the title cannot be edited from its header. This disagrees with `laneResizeFrame`'s `placeTitle` and `addLane`, which both read `regionHeaderOf`.
- evidence: read
- severity: low
- fix: packages/diagram/src/containers/containerTitle.ts
- size: line
- cause: reads `trait.header` instead of `regionHeaderOf(node)`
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
