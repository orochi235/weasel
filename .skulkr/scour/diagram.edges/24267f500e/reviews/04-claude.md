# Findings: diagram.part2_1

## A label added by the default double-click edit ignores the scene's theme font
- where: packages/diagram/src/edgeLabel.ts:25 (LABEL_STYLE), :133 (beginEditing), :145 (EditEdgeLabelOptions.style)
- scenario: a host installs `createEditEdgeLabelAction({ fill: theme.label.fill })` (the CHANGELOG's own example) on a scene built by `diagramScene` with a theme or `font` naming another face, say 'Inter' 16. Double-clicking an edge with no label adds one in `labelStyleOf(DEFAULT_FONT)`, which is sans-serif 10. The labels `diagramScene` built on the same page use `labelStyleOf(ctx.labelFont ?? ctx.font)` (dataEdges.ts:117) / `themeLabelStyle`, so the new label comes out in a different face and size from its neighbors. The option says its default is "the diagram's, two sizes down", and the diagram's face is the scene's, not the package fallback.
- evidence: read
- severity: medium
- fix: packages/diagram/src/edgeLabel.ts, packages/diagram/src/theme/resolve.ts
- size: function
- cause: the default style is a module constant, not read from the scene's `diagram:theme`
- confidence: likely

## labelSize measures width at an unset font size but sets height at 10
- where: packages/diagram/src/edgeLabel.ts:30 (labelSize)
- scenario: `edgeLabelSpec(edgeId, 'yes', { layer, style: { fontFamily: 'Inter' }, measure })` (a style that names no size, which `EditEdgeLabelOptions.style` and `EdgeLabelOptions.style` accept). The estimate branch fills `fontSize` with 10, but the `measure` branch passes `style` as given, so `measure` sizes the text at its own fallback (16 for `canvasMeasure`/`estimatedWidth`) while the height is 10. The box is about 1.6 times too wide for a 10px label. Both branches should measure at the same size.
- evidence: read
- severity: low
- size: line
- cause: fontSize default applied to one branch only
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

<!-- done: 2 findings, files read: 22 -->
