## A double-click on a displaced edge label never reaches the edit action
- where: packages/diagram/src/edgeLabel.ts:176 (editEdgeLabelBinding)
- scenario: Give an edge an end label offset far enough that its text sits clear of the stroke, then double-click the text in DiagramView with onEditLabel set. The label node is unpickable and the binding only accepts selected or unselected node bodies, so the action's labelUnder lookup never runs on the empty-canvas hit. With the label drag affordance installed, its layer hit also fails the body predicate.
- evidence: read
- severity: medium
- fix: packages/diagram/src/diagramEditing.ts
- size: function
- cause: gesture target excludes label hits
- confidence: sure

## Connect previews and committed edges disagree on the fallback router
- where: packages/diagram/src/edge.ts:88 (resolveRouter)
- scenario: Register an orthogonal function under straight in a custom router table, give that table to both the connect preview and edgeDerivePath, and connect with an unregistered router name. The preview consults the table's straight entry. The edge calls the built-in straight function instead and snaps from a jog to a diagonal at commit.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fallback bypasses the supplied registry
- confidence: sure

## Missing named ports are documented to choose the nearest attachment
- where: packages/diagram/src/edgeTrait.ts:13 (EdgeEnd.port)
- scenario: Remove a named port from a wide node while retaining its other ports. A connector that still holds that name may choose a farther port pointing along the route even when a closer port exists. The public trait promises nearest, while resolveEnd uses facing and only considers distance as a tiebreaker.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stale fallback-port documentation
- confidence: sure

## A diagram type with omitted notations cannot read back its emitted notation in a single-type catalog
- where: packages/diagram/src/diagramTypes/doc.ts:55 (diagramTypeOfNotation)
- scenario: Supply a catalog containing just a custom diagram type with no notations, as DiagramType allows. diagramNotationOf emits flowchart for that type, but diagramTypeOfNotation with the same catalog returns null for either flowchart or an omitted notation. The documented flowchart default only applies on the write side.
- evidence: read
- severity: low
- fix:
- size: function
- cause: asymmetric default notation handling
- confidence: sure

## Diagram type stroke defaults disagree on whether an omitted dash inherits
- where: packages/diagram/src/diagramTypes/types.ts:29 (DiagramTypeEdge.dash)
- scenario: Give the diagram a dashed theme and use a type such as Flowchart with no dash override. diagramTypeEdgeStroke retains the dash inherited from themeEdgeStroke. The dash field's comment promises a solid line, inconsistent both with the helper and with the interface's general theme fallback.
- evidence: read
- severity: low
- fix:
- size: line
- cause: conflicting dash default documentation
- confidence: sure

## Force layout ignores the painted minimum width of a cluster
- where: packages/diagram/src/forceClusters.ts:78 (boxOf)
- scenario: Lay out a cluster with one small member and minWidth 400 next to an unrelated node. A node 150 units to the side can lie well outside the force term's member-plus-inset bounds while intersecting the actual 400-unit cluster box. Cluster separation sees no overlap and leaves that space available to outsiders.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cluster bounds omit the declared width floor
- confidence: sure

## Cluster separation pushes against the same sibling cluster twice through its members
- where: packages/diagram/src/forceClusters.ts:193 (separateClusters)
- scenario: Put one body in each of two overlapping sibling clusters with zero inset. The cluster-pair loop applies the full separating impulse split between the two bodies. Each cluster's outsider loop then applies the same impulse again against the other cluster's sole member, for three times the intended relative push. In larger clusters the extra impulses can move only the members touching the other cluster and distort the block.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outsider loop repeats already handled cluster pairs
- confidence: sure

## Off-page stubs still depend on successful routing across the page gap
- where: packages/diagram/src/edge.ts:223 (edgeRouter)
- scenario: Use a custom router for within-page wiring and split a connector across pages. The derivePath only needs the two resolved ports and their stub tips, but it runs the full router before computing the stubs. A custom router that rejects a cross-page route can stop the split path from drawing, and an expensive full route is computed even when no part of it is painted.
- evidence: read
- severity: low
- fix:
- size: function
- cause: split routing branches after ordinary routing
- confidence: likely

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
