## Header hit-tests read only the trait's own header, not the layout's fallback header
- where: packages/diagram/src/containers/containerTitle.ts:37 (regionHeaderAt); packages/diagram/src/containers/canDropInto.ts:94 (diagramDropParentAt)
- scenario: a region whose trait carries no `header` (e.g. `data.diagram.container = { role: 'container' }` with layout `CONTAINER_LAYOUTS['diagram:container']`, or a lane laid out by `DIAGRAM_LANE_ROWS_LAYOUT`). The layout places the title in the fallback header (`layoutHeaderOf`), and `regionHeaderOf` (which `trait.ts` says every reader outside the layout must use) reports that header. But `regionHeaderAt` calls `headerBox(box, trait.header)`, gets null and never finds the header, so double-clicking the visible title does nothing. `diagramDropParentAt` calls `bodyBox(world, trait.header)`, treats the header strip as body, and an insert on the title lands inside the region. It should use `regionHeaderOf(node)` the way `containerActions.placeTitle`, `restackLocked` and `addLane` do.
- evidence: read
- severity: medium
- fix: packages/diagram/src/containers/containerTitle.ts, packages/diagram/src/containers/canDropInto.ts
- size: line
- cause: header answered by two pathways
- confidence: likely

## Release members writes into a locked parent
- where: packages/diagram/src/containers/containerStencils.ts:212 (releasePlan)
- scenario: a container C sits inside a locked container P, or a lane sits in a pool whose parent P is locked. `releasePlan` checks the lock only on C and its subtree (`reachesLocked([node.id])`) and, for a lane, on the pool restack. It never checks the parent that receives the members. `releaseMembers` then runs `scene.move(m, P, …)` and `scene.remove(C)`, which changes P's children (and triggers P's layout) even though core's own insert rule (`childVerdict`) treats a locked region as taking nothing. The action stays enabled and the release goes through. Expected: no plan when `parent` is locked, as with every other locked write.
- evidence: read
- severity: medium
- fix: packages/diagram/src/containers/containerStencils.ts
- size: line
- cause: destination lock not checked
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
