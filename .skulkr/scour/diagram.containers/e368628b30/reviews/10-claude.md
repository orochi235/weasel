# diagram.containers findings

## A lane-boundary drag ending where it started still resizes a lane stored below MIN_LANE_SIZE
- where: packages/diagram/src/containers/containerActions.ts:181 (createLaneResizeAction, `sizeAt` / `onEnd`)
- scenario: a lane built from data or edited with `setPose` to 30 units along the stack; the user drags its boundary a few pixels and back to the press point → `sizeAt` clamps to 40, `40 !== start (30)`, so `onEnd` commits a "Resize lane" entry that grows the lane and every later lane. Before the pointer moves, the preview already jumps the boundary by 10. A drag that ends where it started should change nothing. The no-op test compares the clamped size with the unclamped `start`.
- evidence: read
- severity: low
- fix: packages/diagram/src/containers/containerActions.ts
- size: line
- cause: no-op test against unclamped start
- confidence: sure

## Removing a pool's last lane collapses the pool to MIN_LANE_SIZE along its stack
- where: packages/diagram/src/containers/laneStack.ts:105 (laneStackLayout `resized`, used by `depart`)
- scenario: a pool 300 tall (rows) whose lanes are released one by one with Release members, or deleted. When the last lane departs, `resized` computes `total = max(MIN_LANE_SIZE, 0) = 40`, and the pool's bounds are rewritten to 40 tall, while its width is kept. `rest`, the fit path, leaves an empty pool its size, so the two paths disagree about an empty pool. The next add-lane then sets the pool to 120 (the new lane's size) rather than "growing to hold it".
- evidence: read (layoutPass.ts:192–205 runs `depart` on a departure and `arrive` on an add)
- severity: low
- fix: packages/diagram/src/containers/laneStack.ts
- size: line
- cause: empty-pool total clamped to a lane minimum
- confidence: likely

## addLane's default title can repeat an existing lane's title
- where: packages/diagram/src/containers/containerStencils.ts:174 (addLane)
- scenario: a new pool has "Lane 1" and "Lane 2"; the user releases "Lane 1" and clicks add-lane → the new lane is titled `Lane ${lanes.length + 1}` = "Lane 2", so the pool has two lanes titled "Lane 2". The title comes from the lane count, not from the titles already in use.
- evidence: read
- severity: low
- size: line
- cause: title numbered from the lane count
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

<!-- done: 3 findings, files read: 12 -->
