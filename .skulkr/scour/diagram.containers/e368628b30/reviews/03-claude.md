# Findings: diagram.containers

## An insert's drop-parent walk skips the whole subtree of a node hidden only by its own layer
- where: packages/diagram/src/containers/canDropInto.ts:94 (diagramDropParentAt)
- scenario: an outer node sits on a hidden layer and holds a container tagged to a visible layer. `Scene.isHidden` says a hidden layer hides only the nodes tagged to it, so the inner container is still drawn. The walk does `continue` on `isHidden(id)` before recursing, so it never reaches the inner container. A stencil drawn over that visible container lands at the top level, or in an outer region, instead of inside it. It should skip only that node as a candidate (childVerdict already refuses a hidden parent) and still walk its children.
- evidence: read (Scene.isHidden doc, packages/core/src/core/scene/types.ts:218)
- severity: low
- size: line
- cause: hidden-node skip also prunes the descent
- confidence: likely

## A lane smaller than MIN_LANE_SIZE jumps to the minimum on the first move of a boundary drag, and can't keep its size
- where: packages/diagram/src/containers/containerActions.ts:174 (createLaneResizeAction start / sizeAt)
- scenario: a lane is 30 units along the stack (from data, a generic resize, or a hand-written pose; the stack layout clamps only the last lane). The user presses its boundary and moves 1 px. `sizeAt` clamps to 40, which differs from `start` (30), so the preview jumps 10 units. Dragging back can never return the lane to 30, and any release commits at least 40. The clamp should be `Math.max(Math.min(MIN_LANE_SIZE, start), …)`, or the "no change" check should compare against the clamped start.
- evidence: read
- severity: low
- size: line
- cause: clamp floor ignores a start below the floor
- confidence: sure

## addLane with an index appends at the end when that lane's place can't be read back
- where: packages/diagram/src/containers/containerStencils.ts:160 (addLane)
- scenario: `inBox(lanes[index])` returns null when the decompose against the pool's box fails (a singular frame). Then `at` is null and `boundary` falls to the pool's end, so `addLane(scene, pool, 0)` adds the lane at the end and returns its id as if it had succeeded. Meanwhile `themeWrites` recolors `lanes.slice(index)` as though they had moved. It should return null and change nothing, as `releasePlan` does when `localUnder` is null.
- evidence: read
- severity: low
- size: line
- cause: null from inBox read as "no index"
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
