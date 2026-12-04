# diagram.containers — reviewer findings

## Release members moves members into another container without asking `canDropInto` / `canReparent`
- where: packages/diagram/src/containers/containerStencils.ts:188 (releasePlan)
- scenario: a consumer passes `diagramCanDropInto(scene, canReparent)` with a `canReparent` that refuses some node in container `outer`. A container `inner` inside `outer` holds that node. Run "Release members" on `inner`: `releasePlan` moves its members into `outer` (or, for a lane, into the pool's parent) at `scene.move`, and nothing asks the drop rules. The node lands in a container the consumer's rule refuses. A drag into `outer` would have been refused. The release should be refused (canReleaseMembers false) or should leave the refused members out.
- evidence: read
- severity: low
- fix: packages/diagram/src/containers/containerStencils.ts, packages/diagram/src/containers/containerActions.ts
- size: function
- cause: release path skips the drop verdict
- confidence: likely

## `laneStack` rest grows the pool by rounding error, so the layout reports new bounds on a pool that already fits
- where: packages/diagram/src/containers/laneStack.ts:131-136 (laneStackLayout, rest)
- scenario: lane sizes that are not exact binary fractions, such as the sizes a boundary drag produces through `perWorld` scaling (for example 97.3 and 142.7). `last.size` is set to `last + along − sum`, then `total` is summed again. The second float sum can exceed `along(container.bounds)` by an ulp, so `total <= along` fails. `rest` then returns `bounds` with the height or width moved by about 1e-14, and `fit` or `childPoses` hands back a pool resize that is not real. This happens on every pass. The comparison should allow an epsilon tolerance, or `bounds` should be returned only when the clamp to `MIN_LANE_SIZE` actually fired.
- evidence: read
- severity: low
- size: line
- cause: exact float compare after re-summing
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
