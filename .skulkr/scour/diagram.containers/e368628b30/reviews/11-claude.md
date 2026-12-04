# Findings: diagram.containers

## A lane narrower than MIN_LANE_SIZE resizes to 40 on any drag, even one that ends where it began
- where: packages/diagram/src/containers/containerActions.ts:188 (createLaneResizeAction, `sizeAt` / `onEnd`)
- scenario: a lane stored at 30 along its pool's stack, which `DiagramData` or `scene.setPose` can produce because only the layout's last lane is held to the minimum. The user presses its boundary, drags past the threshold and lets go at the press point. `sizeAt` returns `max(40, 30 + 0) = 40`, which is `!== start` (30), so `onMove` previews a jump to 40 and `onEnd` commits a "Resize lane" entry. A drag with no net movement should change nothing. The clamp should apply to the change, or `start` should be compared after the same clamp.
- evidence: read
- severity: low
- size: line
- cause: clamped size compared against unclamped start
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
