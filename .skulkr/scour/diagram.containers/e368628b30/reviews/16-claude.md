# Findings: diagram.containers

## Lane resize's lock check skips the earlier lanes that the pool's layout restacks after the commit
- where: packages/diagram/src/containers/laneBoundaryLayer.ts:85 (laneResizeLocked)
- scenario: a pool whose lanes do not sit flush in stack order (a lane imported or nudged off its stacked place, or a gap left between two lanes) and one of the lanes before the dragged boundary locked. `laneResizeLocked` checks only the pool, the two titles, the dragged lane, and the lanes after it, so the boundary is offered and the resize commits. The pool's `setPose` then runs the lane-stack layout's `fit` (`rest`), which restacks every lane from the pool's start and so moves the locked earlier lane. `addLaneLocked`/`restackLocked` answer the same question by also checking each kept lane that is not already where the stack puts it; the resize check should do the same, or the resize should be refused.
- evidence: read (laneBoundaryLayer.ts:85, containerStencils.ts:117 restackLocked, laneStack.ts `rest`, core layoutPass.ts:209 running `fit`)
- severity: low
- fix: packages/diagram/src/containers/laneBoundaryLayer.ts, packages/diagram/src/containers/containerStencils.ts
- size: function
- cause: two lock checks for one restack, only one counting the kept lanes
- confidence: likely

## A lane added with `addLane` is titled by lane count, so it repeats an existing title or lands out of order
- where: packages/diagram/src/containers/containerStencils.ts:180 (addLane)
- scenario: a pool built with `Lane 1`, `Lane 2`, `Lane 3`. Release members on `Lane 2`, then click the add-lane button: the new lane is titled `Lane 3`, the same as the existing third lane. Likewise `addLane(scene, pool, 0)` on a two-lane pool puts `Lane 3` first. The title should be one no lane in the pool already has (for example the lowest unused `Lane N`).
- evidence: read
- severity: low
- size: line
- cause: title numbered by `lanes.length + 1`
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

<!-- done: 2 findings, files read: 12 -->
