# Findings: diagram.containers

No defect I would defend to a fixer survived tracing. Paths checked and found consistent:

- Lane resize: what `laneResizeFrame` writes (lane, lane title, pool, pool title, later lanes, and their carried
  descendants in a world-pose scene) against what `laneResizeLocked` gates, both match.
- `addLane` and lane release: what the layout's restack writes (`arrive`/`depart` → `resized`) against what
  `restackLocked` checks (kept lanes not in place, moved lanes, and what they hold), both match.
- `laneStack` drop reflow: core hands `children` without the drop's members (`LayoutDrop` doc), so `insertAt`
  does not count a reordered lane twice.
- `containerBuild` with `parent`: `stencilTool` hands it bounds already local to that parent, so
  `localizeWorldPoses` only needs to localize the lanes and titles under the new region.
- `CONTAINER_LAYOUTS` reaches the registry by spread (`edge.ts`), so only its own keys are copied and no
  prototype lookup happens.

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
