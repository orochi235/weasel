# Findings: diagram.part2_1

No defects found that I would defend to a fixer. What I checked against the code outside the list:

- `GraphCluster.members` holds every participant through nested clusters (`graph.ts:61`), so `separateClusters` does not push a parent cluster's nested bodies out, and `depthOf` and `clusterCohesion` cover them.
- `effect.entry.ts`: every value it re-exports exists under `packages/diagram/src/effect`.
- `diagramViewProps.ts` defaults match `DiagramView.tsx`: `pickEdges`, `enableKeybindings`, `ports`, `onEdit` turning on moves and container edits, and `fitPadding`.
- `fitContainers.sameBox`: `settleWithinRounding` returns `current` within tolerance, so the comparison is right.
- `entryMemo` callers key on `id`, `read`, `poseDescriptor` and `frame` only, so the strong map stays bounded.
- `force3` and `movesFrom` both use a default tolerance of `1e-6`.

## Files read
packages/diagram/src/diagramTypes/types.ts
packages/diagram/src/diagramViewProps.ts
packages/diagram/src/edge.ts
packages/diagram/src/edgeEndLayer.ts
packages/diagram/src/edgeId.ts
packages/diagram/src/edgeLabel.ts
packages/diagram/src/edgeStroke.ts
packages/diagram/src/edgeTrait.ts
packages/diagram/src/effect-audio.entry.ts
packages/diagram/src/effect.entry.ts
packages/diagram/src/entryMemo.ts
packages/diagram/src/faceCapCenter.ts
packages/diagram/src/faceMeasure.ts
packages/diagram/src/faceRemeasure.ts
packages/diagram/src/firstSight.ts
packages/diagram/src/fitContainers.ts
packages/diagram/src/footprint.ts
packages/diagram/src/force.bench.ts
packages/diagram/src/force.ts
packages/diagram/src/force3.ts
packages/diagram/src/forceClusters.ts
packages/diagram/src/forceTerms.ts

<!-- done: 0 findings, files read: 22 -->
