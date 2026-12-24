## An empty diagram-type catalog loses saved stencil-group choices
- where: packages/diagram/src/diagramTypes/doc.ts:39 (diagramTypeDocOf)
- scenario: Pass an empty custom catalog and call addStencilGroup for a group outside the shipped flowchart defaults. The writer saves the fallback flowchart ID with the new group, but the reader rejects that ID because the empty catalog has no own entry and returns the defaults. The fallback type should retain its saved groups.
- evidence: read
- severity: low
- fix: packages/diagram/src/diagramTypes/doc.ts
- size: line
- cause: fallback type excluded from document validation
- confidence: sure

## Editing an unlabeled locked edge can create a new label
- where: packages/diagram/src/edgeLabel.ts:124 (beginEditing)
- scenario: Double-click the body of a pickable locked edge with no label. The action checks that the edge exists, adds a label as a follower, and only then calls startEdit. Creating the label already changes the document even if the text editor rejects a locked target. The action should decline the locked edge before creating its label.
- evidence: read
- severity: medium
- fix: packages/diagram/src/edgeLabel.ts
- size: function
- cause: missing edge-lock check before insertion
- confidence: likely

## Explicit connector IDs can collide with generated label IDs
- where: packages/diagram/src/edgeLabel.ts:37 (edgeLabelIdOf)
- scenario: Give one connector ID wire and another connector ID wire/label, and name the first connector's middle label. Both the second connector and the first connector's label receive scene ID wire/label. These distinct objects should be addressable independently. Escaping slash in generated edge IDs does not cover explicit IDs, which edgeIdOf returns verbatim.
- evidence: read
- severity: medium
- fix: packages/diagram/src/edgeId.ts
- size: design
- cause: explicit IDs share an unescaped namespace with generated child IDs
- confidence: sure

## DiagramView accepts router names that it cannot report
- where: packages/diagram/src/diagramViewProps.ts:222 (DiagramViewProps.portOptions)
- scenario: Pass portOptions.router as a misspelled orthogonal key and draw a connector. The string type accepts it, the connect preview falls back to straight, and the emitted edge drops the name, so diagramScene draws the accepted connection with its normal bezier default. A data-oriented prop that cannot carry arbitrary router names through to DataEdge should reject them at the type boundary.
- evidence: read
- severity: low
- fix: packages/diagram/src/diagramEditing.ts
- size: design
- cause: view exposes the unrestricted scene-action router key
- confidence: sure

## Force layout ignores a cluster's minimum width when clearing its neighbors
- where: packages/diagram/src/forceClusters.ts:78 (boxOf)
- scenario: Lay out a cluster with one narrow node and a wide heading, beside another node at the same y. dataClusters provides minWidth for the heading and the rendered cluster widens symmetrically to it. Force separation uses only the member bounds and inset, so the neighbor can be clear of the simulated box while still inside the drawn cluster. The simulated box should match the drawn width, including when nested.
- evidence: read
- severity: medium
- fix: packages/diagram/src/forceClusters.ts
- size: function
- cause: cluster collision bounds omit minWidth
- confidence: sure

## A replacement straight router is skipped for implicit and unknown router keys
- where: packages/diagram/src/edge.ts:88 (resolveRouter)
- scenario: Register a custom straight router and draw an edge naming straight, then clear the edge's router field. Both resolutions report straight as the effective key, but the second uses the built-in function. The connect preview resolves its default straight key through the registry, so a preview and an implicit edge can also differ with the same registry.
- evidence: read
- severity: low
- fix: packages/diagram/src/edge.ts
- size: line
- cause: fallback key bypasses the registry
- confidence: sure

## Connector-label editing can redirect a click on a locked end label to the middle label
- where: packages/diagram/src/edgeLabel.ts:104 (edgeUnder)
- scenario: Put an end label on the route using zero offset, lock just that label, then double-click it where the connector passes underneath. labelUnder only returns editable labels, so the click falls through to the connector and opens or creates its middle label. The locked end label should still determine what the click landed on and suppress the edit there.
- evidence: read
- severity: medium
- fix: packages/diagram/src/labelDragLayer.ts
- size: function
- cause: hit testing drops locked labels before resolving the click target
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

<!-- done: 7 findings, files read: 26 -->
