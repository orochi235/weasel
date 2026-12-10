# diagram.part2_1 findings

No defects I would defend to a fixer survived checking. Candidates traced and dropped:

- `forceClusters.ts` membership: `GraphCluster.members` is documented inclusive of nested clusters (`graph.ts:61`), so `memberSets`, `shove` and `depthOf` cover nested bodies correctly.
- `fitContainers.ts` `sameBox`: `settleWithinRounding` returns `current` when within rounding (`core/.../settleWithinRounding.ts:15`), so `=== a[k]` is the right test.
- `force3.ts` tolerance default 1e-6 matches `layout.ts:114` `DEFAULT_TOLERANCE`, which `force` uses through `movesFrom`.
- `entryMemo.ts` key tuples in `marks.ts:116` and `shape.ts:121` cover every option of `MarkShapeOptions` / `DiagramShapeOptions`; strong keys are only ids.
- `diagramViewProps.ts` defaults for `pickEdges`, `enableKeybindings`, `worldAt`, `visible`, `rectOf`, `subscribeFrame` match `DiagramView.tsx:78-79,149-152,244-268`.
- `faceRemeasure.ts`: locked bodies are skipped inside `relayoutBodies` (`bodyRelayout.ts:96`).
- `edgeId.ts`: every separator and the backslash are escaped; undefined vs empty port/label stay distinct.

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
