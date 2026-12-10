## A label added by double-click is set in the built-in face, not the diagram's theme face
- where: packages/diagram/src/edgeLabel.ts:25 (LABEL_STYLE, used by beginEditing via edgeLabelSpec)
- scenario: a host installs `createEditEdgeLabelAction({ fill: theme.label.fill })` (the CHANGELOG's own example) on a diagram whose theme font is, say, 16px serif. Double-clicking an unlabeled edge adds a label set in sans-serif 10px (`labelStyleOf(DEFAULT_FONT)`), while every label `diagramScene` builds for that diagram is `labelStyleOf(ctx.labelFont ?? ctx.font)` (dataEdges.ts:117) or `themeLabelStyle(theme)`. The option's doc says the default is "the diagram's, two sizes down", but the action never reads the scene's `diagram:theme`; the new label is mismatched in face and size until the host passes `style` itself.
- evidence: read
- severity: low
- fix: packages/diagram/src/edgeLabel.ts, packages/diagram/src/theme/resolve.ts
- size: function
- cause: default style fixed at module load instead of read from the scene's theme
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
