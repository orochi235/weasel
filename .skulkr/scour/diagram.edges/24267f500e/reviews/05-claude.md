## A label added by the default edit-edge-label action ignores the diagram's own font
- where: packages/diagram/src/edgeLabel.ts:137 (beginEditing), with LABEL_STYLE at :25
- scenario: a host builds its diagram with `font: { fontFamily: 'Inter', fontSize: 16 }` (or a theme whose label font is set) and installs `createEditEdgeLabelAction({ fill })` without `style`. Double-clicking an unlabeled edge adds a label set in 10px sans-serif (`labelStyleOf(DEFAULT_FONT)`), while every label `diagramScene` built is 14px Inter (`labelStyleOf(ctx.labelFont ?? ctx.font)` in dataEdges.ts). `EditEdgeLabelOptions.style` documents the default as "the diagram's, two sizes down"; the code uses the fallback face for a scene that names none, whatever the scene names. The default should read the scene's theme (`themeLabelStyle`), as `RemeasureOptions.theme` defaults to the scene's own `diagram:theme`.
- evidence: read
- severity: low
- fix: packages/diagram/src/edgeLabel.ts
- size: function
- cause: default style hardwired to DEFAULT_FONT
- confidence: likely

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

<!-- done: 1 findings, files read: 22 -->
