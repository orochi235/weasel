# Findings: diagram.containers

## A pool with no header in its trait has three different headers depending on which path asks
- where: packages/diagram/src/containers/containerActions.ts:107 (laneResizeFrame, placeTitle)
- scenario: a pool node whose `data.diagram.container` carries no `header` (built by hand or from data that omits it), on a `laneStackLayout({ axis, headerSize: 40 })`. The layout places the title and the lanes under `poolHeader(axis, 40)` (`layoutHeaderOf` with its fallback). `addLane` and `restackLocked` (containerStencils.ts:115, :153) assume `poolHeader(axis)`, which is 32 deep, so the new lane's cross-stack box and the "already in place" lock test are off by 8. `laneResizeFrame`'s `placeTitle` passes `diagramContainerOf(node)?.header` with no fallback, so `titleInFrame` gets `undefined` and writes the pool's title as a zero-height strip across the top (`{ ...bounds, height: 0 }`). The layout then puts it back on the next arrange, so the resize preview draws it collapsed. All three should read the header the layout reads.
- evidence: read
- severity: low
- fix: packages/diagram/src/containers/containerActions.ts, packages/diagram/src/containers/containerStencils.ts
- size: function
- cause: header fallback decided separately in each caller
- confidence: likely

## diagramDropParentAt calls the scene composition's `compose` detached from its object
- where: packages/diagram/src/containers/canDropInto.ts:84 (diagramDropParentAt)
- scenario: `const compose = scene.composition?.compose`, then `compose(frame, pose)`. A scene built with a custom `PoseComposition` written as a class or object whose `compose` reads `this` (a public extension point; core calls it as `composition.compose(...)` everywhere else) throws or misbehaves here when an insert looks for its parent. The built-in compositions are plain functions, so they are unaffected.
- evidence: read
- severity: low
- size: line
- cause: unbound method reference
- confidence: likely

## A lane drawn smaller than MIN_LANE_SIZE jumps on the first move of its boundary drag, and a drag back to the start still commits
- where: packages/diagram/src/containers/containerActions.ts:182 (createLaneResizeAction, sizeAt / onEnd)
- scenario: a lane whose stored size along the stack is below 40 (`rest` lets every lane but the last stay under the minimum, and data can set it). `start` is that size, but `sizeAt` clamps every reading to at least `MIN_LANE_SIZE`. So the first `onMove` previews the lane at 40 even with no pointer movement, and a drag that returns to the press point ends with `size (40) !== start`, which commits a "Resize lane" history entry. Expected: no movement means no change, and no entry.
- evidence: read
- severity: low
- size: line
- cause: clamp applied before comparing with the unclamped start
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

<!-- done: 3 findings, files read: 12 -->
