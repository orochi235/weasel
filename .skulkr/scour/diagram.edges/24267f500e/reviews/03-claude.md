# Findings: diagram.part2_1

## The default edit-edge-label action sets a new label in sans-serif 10, ignoring the scene's theme font
- where: packages/diagram/src/edgeLabel.ts:25 (LABEL_STYLE, used by beginEditing via edgeLabelSpec)
- scenario: a host installs `createEditEdgeLabelAction()` (or `{ fill }` only, as the CHANGELOG example does) on a diagram whose theme or `diagramScene` font is e.g. Georgia 16. Double-clicking an unlabeled edge adds a label styled `labelStyleOf(DEFAULT_FONT)` = sans-serif 10, while every label `diagramScene` built (`dataEdges.ts:49,117`, `themeLabelStyle`) is the theme's label font. The option's doc says "Default the diagram's, two sizes down", but the default is a hard-coded face, so two answers to "what face is an edge label in" disagree. `labels/fit.ts:32` falls back to the same constant.
- evidence: read
- severity: low
- fix: packages/diagram/src/edgeLabel.ts, packages/diagram/src/labels/fit.ts
- size: function
- cause: default style not read from the scene's theme
- confidence: likely

## Edge-end handles are routed without the edge's own routing options
- where: packages/diagram/src/edgeEndLayer.ts:72 (createEdgeEnds)
- scenario: a consumer registers its own `edgeDerivePath({ selfLoopStandoff: 40 })` (as the `EDGE_DERIVE_PATH` doc invites). `createEdgeEnds` builds its router from `EdgeEndOptions`, which has no `selfLoopStandoff` and never reads the edge's registered `derivePath`. For a self-loop, the reconnect handles sit at the ports picked under the default standoff, not where the drawn path's ends are. The doc says the ends are "routed as the edge's own `derivePath` routes it".
- evidence: read
- severity: low
- fix: packages/diagram/src/edgeEndLayer.ts
- size: function
- cause: route options duplicated rather than taken from the edge's derivePath
- confidence: likely

## entryMemo keeps every primitive key it ever sees
- where: packages/diagram/src/entryMemo.ts:19 (entryMemo)
- scenario: object keys are held weakly, but primitive keys (a color string, a size) go into a strong `Map` at each level and are never evicted. If a host registers painters with ever-changing primitive options, such as a color picked live, each distinct value adds a level that is never freed.
- evidence: read
- severity: low
- size: function
- cause: cache without a bound on strong keys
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

<!-- done: 3 findings, files read: 22 -->
