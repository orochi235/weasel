## The endpoint documentation promises the nearest port although routing chooses by facing
- where: packages/diagram/src/edgeTrait.ts:13 (EdgeEnd.port)
- scenario: A wide shape has two candidate ports. The nearby port points away from the next bend and the farther port points toward it. An edge with no named port uses the farther port via resolveEnd and facing, while the public trait says it falls back to the nearest port.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: stale port selection documentation
- confidence: sure

## Releasing a memoized tuple can retain its value through a longer tuple
- where: packages/diagram/src/entryMemo.ts:36 (entryMemo)
- scenario: Acquire entries for ['painter'] and ['painter', 'dark'], release the first, and acquire ['painter'] with a new builder. It returns the old entry because the longer tuple still holds the prefix level. Each tuple should release its own value when its last caller releases it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: tuple value lifetime uses subtree reference count
- confidence: sure

## A throwing memo builder leaves its tuple held
- where: packages/diagram/src/entryMemo.ts:28 (entryMemo)
- scenario: A builder throws while constructing a painter. The acquisition has already incremented the counts and never returns a release. A later successful acquisition of the same tuple cannot release the entry fully, so a primitive-keyed branch remains retained.
- evidence: read
- severity: low
- fix:
- size: function
- cause: references acquired before fallible construction
- confidence: sure

## Flowchart notation does not resolve a custom flowchart type that omits notations
- where: packages/diagram/src/diagramTypes/doc.ts:55 (diagramTypeOfNotation)
- scenario: A host supplies a catalog with one flowchart type and omits its optional notations. diagramNotationOf writes flowchart, but diagramTypeOfNotation returns null for that same catalog and notation. The type's documented default is flowchart.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inconsistent default notation
- confidence: sure

## Double-clicking a locked connector can add a label
- where: packages/diagram/src/edgeLabel.ts:104 (edgeUnder)
- scenario: Double-click a locked connector that still answers nodeAtPoint and has no label. The label hit path filters locked edges, but the connector body path checks only the trait. The default commit adds a new label on the locked connector.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing lock check on body hits
- confidence: sure

## Force separation ignores the extra width a cluster reserves
- where: packages/diagram/src/forceClusters.ts:78 (boxOf)
- scenario: A graph cluster with one narrow member and minWidth 400 sits near an unrelated node. The force checks clearance against only the member and inset, so it applies no cluster separation where the visibly widened cluster already covers the unrelated node.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cluster bounds omit minWidth
- confidence: sure

## A later pinned body does not trigger the initial nudge of its coincident neighbor
- where: packages/diagram/src/forceTerms.ts:204 (separate)
- scenario: An unpinned node is first in graph order and a pinned node shares its exact center. The first is skipped as the first occurrence and the second is skipped because it is pinned. The initial state stays coincident, so charge and link forces contribute zero on the first tick even though the movable body could have been nudged. Reversing the order avoids the problem.
- evidence: read
- severity: low
- fix:
- size: function
- cause: seed offsets depend on pin order
- confidence: sure

## An explicit edge-end pose descriptor can lose to the path's frame
- where: packages/diagram/src/edgeEndLayer.ts:75 (createEdgeEnds)
- scenario: A custom-pose scene supplies an edge path with a frame and gives createEdgeEnds a different poseDescriptor without a frame. The options are spread together, leaving the recorded frame in place. frameFor prefers that frame, so the explicit descriptor cannot override the recorded geometry as documented.
- evidence: read
- severity: low
- fix:
- size: function
- cause: precedence applied by property instead of geometry source
- confidence: sure

## Files read

packages/diagram/src/diagramTypes/doc.ts
packages/diagram/src/diagramTypes/edge.ts
packages/diagram/src/diagramTypes/index.ts
packages/diagram/src/diagramTypes/types.ts
packages/diagram/src/diagramViewProps.ts
packages/diagram/src/edge.ts
packages/diagram/src/edgeEndLayer.ts
packages/diagram/src/edgeId.ts
packages/diagram/src/edgeLabel.ts
packages/diagram/src/edgeStroke.ts
packages/diagram/src/edgeTrait.ts
packages/diagram/src/editSummary.ts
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

<!-- done: 8 findings, files read: 26 -->
