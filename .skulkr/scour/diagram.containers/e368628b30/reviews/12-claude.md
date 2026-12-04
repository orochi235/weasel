## addLane names a new lane `Lane ${lanes.length + 1}`, so it repeats an existing title or numbers out of order
- where: packages/diagram/src/containers/containerStencils.ts:175 (addLane)
- scenario: a new pool has `Lane 1` and `Lane 2`. Delete `Lane 1`, then click the add-lane button: the new lane is titled `Lane 2`, the same as the lane already there. Likewise, `addLane(scene, pool, 0)` on that two-lane pool puts a lane titled `Lane 3` above `Lane 1`. The title should be one the pool doesn't already use (for example, the lowest unused `Lane N`), or should follow the lane's place in the stack.
- evidence: read
- severity: low
- fix: packages/diagram/src/containers/containerStencils.ts
- size: line
- cause: title taken from the lane count, not from the titles already in the pool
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
