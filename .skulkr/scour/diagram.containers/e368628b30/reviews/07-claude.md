# Findings: diagram.containers

No defect I would defend to a fixer turned up in this area. Candidates checked and set aside:

- `diagramDropParentAt` calls `scene.composition.compose` unbound: the compositions are object literals over free functions (`RIGID_POSE_COMPOSITION`, `RECT_POSE_COMPOSITION`), and `buildSceneTree` does the same, so `this` is never read.
- The add-lane button's custom paint ignores the standoff: core hands `draw` the standoff-applied anchor (`pointRegionAnchor` in `composeAffordanceLayer.worldOf`), so the paint and the hit area agree. `viewToTransform` has no rotation, so drawing with pan and zoom alone is complete.
- Mixed stored and world units in `laneResizeFrame`, `restackLocked` and `addLane`: no `RectPose` composition scales (only identity, translation and rigid), so stored and world sizes match.
- `laneResizeFrame` places the lane's title through the pool's old world pose: the title is composed and then decomposed under the same frame, so the error cancels out.
- `laneScratchOf` on a null payload: `payloadOf` already returns `undefined` for null.
- A multi-select release (pool with its own lane, or nested containers): each `releasePlan` is recomputed inside the batch, and an id already removed yields null.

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

<!-- done: 0 findings, files read: 12 -->
