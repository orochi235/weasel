# Findings: diagram.containers

## A drag whose selection includes a connector or label is refused entry to every container, so its shapes cannot be dropped in
- where: packages/diagram/src/containers/canDropInto.ts:38 (diagramCanDropInto, `allowed`)
- scenario: marquee-select two shapes and the connector between them (ordinary: a marquee takes the edge too), drag them over a container or lane. The move action asks `canDropInto(container, outermost(ids))` once for the whole selection (packages/editing/src/actions/move/session.ts:163-164), and `allowed` returns false as soon as `ids.some(attached)`. The whole drop is refused and the shapes stay at the top level. The docstring says edges and labels "stay where they are, drawn from what they are attached to", which a refusal of the shapes does not do: the shapes should go in and the edge or label should stay put. The test file covers only a selection that is nothing but an edge (canDropInto.test.ts:75).
- evidence: read (canDropInto.ts; the move session's single verdict over the outermost ids)
- severity: medium
- fix: packages/diagram/src/containers/canDropInto.ts, possibly packages/editing/src/actions/move/session.ts (the move would need to reparent only the non-attached ids)
- size: design
- cause: all-or-nothing verdict over a mixed selection
- confidence: likely

## A lane stored below MIN_LANE_SIZE jumps to MIN_LANE_SIZE on the first pixel of a boundary drag
- where: packages/diagram/src/containers/containerActions.ts:183 (createLaneResizeAction, `sizeAt`)
- scenario: a lane whose stored size along the stack is under 40 (a pool built from imported data, or a middle lane: `laneStackLayout`'s `rest` clamps only the last lane). Pressing its boundary and moving 1px gives `sizeAt = max(40, start ± 1) = 40 ≠ start`, so the preview and the commit resize the lane to 40 and shift every later lane, though the pointer barely moved. The clamp should apply to the result of a move, measured from `start`, without turning a near-zero drag into a resize. For example, `onMove` and `onEnd` could treat "pointer at press" as no change.
- evidence: read
- severity: low
- size: line
- cause: clamp applied before comparing with the unclamped start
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
