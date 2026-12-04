## A new pool with more lanes than fit is inserted smaller than the lanes it holds
- where: packages/diagram/src/containers/regionSpecs.ts:103 (firstLanes), packages/diagram/src/containers/containerStencils.ts:55 (containerBuild)
- scenario: a stencil with `lanes: ['A','B','C','D','E']` drawn as a 100-tall row pool. `firstLanes` clamps each lane to `MIN_LANE_SIZE` (40), so the lanes span 200, but the pool spec keeps `at.height` of 100. The insert ops store a pool half the length of its stack. The lanes hang past its end until something runs the pool layout's `fit`. The pool's size along the stack should be the lanes' total, which is what `laneStackLayout` promises ("The pool's size along the stack is the sum of its lanes").
- evidence: read
- severity: low
- fix: packages/diagram/src/containers/containerStencils.ts
- size: function
- cause: lane size clamped without growing the pool spec
- confidence: likely

## Release members with `commitRelease` hands the commit ids that an earlier commit already removed, and records no single history entry
- where: packages/diagram/src/containers/containerActions.ts:246 (createReleaseMembersAction run)
- scenario: the selection holds a pool and one of its lanes. The default path recomputes each plan inside the batch, so the lane's release is a no-op once the pool is gone. With `commitRelease`, `ids` is computed once up front, so the commit is called for the pool and then for the lane, which no longer exists. Each call also lands as its own history entry, though the action's doc says "in one history entry". The custom path should get the same filtering (skip an id that an earlier release removed) and be wrapped in `scene.batch` as the default path is.
- evidence: read
- severity: low
- size: function
- cause: ids precomputed; custom path skips the batch and the recheck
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
