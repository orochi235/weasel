## Initial layout reserves route space for authored waypoints
- where: packages/diagram/src/fromData.ts:73 (graphEdgeOf)
- scenario: Load a layered diagram with an edge that explicitly supplies waypoints. The initial graph omits authored route ownership, so the planner can reserve intermediate rank space and order other nodes around a synthetic route whose waypoints the scene discards in favor of the authored ones. Relayout of the same scene marks the edge authored.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: route ownership omitted from data graph
- confidence: sure

## Edges crossing a container boundary reserve label space that their labels cannot use
- where: packages/diagram/src/fromData.ts:294 (layOut)
- scenario: Give an edge from a child of a boxed container to an external node a long mid label. Layout reserves room beside the synthetic edge from the container, but mainSpecs discards the plan for every remapped edge. The real label stays on the child-to-node route and can overlap other content while the reserved space is empty.
- evidence: read
- severity: medium
- fix: packages/diagram/src/graph.ts
- size: function
- cause: label room retained after endpoint remapping
- confidence: likely

## Relayout reserves a label rank for an obstacle-avoiding connector
- where: packages/diagram/src/graph.ts:191 (buildGraph)
- scenario: Load a labeled edge with router 'avoid' and no authored stops, then run layered layout on the scene. Initial layout excludes its label from rank spacing, but the scene graph includes it because layoutOwnsRoute returns true. The live route writer excludes avoid routes, so the extra rank cannot station that label.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: label room uses route ownership instead of write eligibility
- confidence: sure

## Edges with different endpoint labels can silently collapse into one
- where: packages/diagram/src/fromData.ts:193 (mainSpecs)
- scenario: Provide two UML associations between the same nodes and ports with no center text, one with endLabels.to '1' and one with endLabels.to '*'. The generated identity is identical and the second entry is silently discarded, including its distinct text. Distinct associations need distinct identities or an explicit collision error.
- evidence: read
- severity: medium
- fix: packages/diagram/src/edgeId.ts
- size: function
- cause: duplicate detection ignores endpoint labels
- confidence: sure

## Reset label moves dragged endpoint text to the middle
- where: packages/diagram/src/labelCommands.ts:18 (draggedLabels)
- scenario: Drag the destination multiplicity on a UML association, then select the edge and invoke Reset label. The command sends null for the endpoint label and the default commit assigns LABEL_PLACEMENT, so the multiplicity moves to the middle instead of returning to the destination with its endpoint inset.
- evidence: read
- severity: medium
- fix: packages/diagram/src/moveLabelAction.ts
- size: function
- cause: one reset placement for all label roles
- confidence: sure

## Header clicks on a rotated body test the wrong edge
- where: packages/diagram/src/headerClick.ts:16 (onHeaderBand)
- scenario: Rotate a rectangular, headed body by 90 degrees and click its painted header halfway along the rotated side. The test checks a horizontal slice along the top of the world AABB, so most of the painted header misses and clicks in the body near the AABB top can invoke the header callback.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: header hit test uses axis-aligned world bounds
- confidence: sure

## An explained refusal over bare canvas gives no feedback
- where: packages/diagram/src/itemDrop.ts:114 (createItemDropAction)
- scenario: A palette restricted to containers returns { refuse: 'Drop inside a container' } when target is null. The action rejects the drop but returns no overlay over bare canvas, suppressing the host's reason even though a refusal object requests feedback at the pointer.
- evidence: read
- severity: low
- fix:
- size: function
- cause: target outline guard also suppresses refusal text
- confidence: sure

## Drop index can put a pointer above a member after that member
- where: packages/diagram/src/itemDropTarget.ts:43 (placeAmong)
- scenario: In a non-reorderable container, place a tall member at x=0, y=0 with height 100 and a short member at x=100, y=40 with height 20. At x=10, y=80 the index counts the lower short member but skips the earlier tall member, yielding 1. Under the documented top-to-bottom order both member positions precede the pointer, so the index should be 2.
- evidence: read
- severity: low
- fix:
- size: function
- cause: per-box containment heuristic does not define reading order
- confidence: sure

## A failed replacement can carry a released fallback into the next image swap
- where: packages/diagram/src/imageRelease.ts:23 (withPreviousImages)
- scenario: Start with a decoded slot image A, swap to B, let B fail, then swap to C. A was released on B's failure or by the next settle that saw the failure, but the held specs still carry A and C inherits it. The painter cannot draw that released fallback, and the release bookkeeping can count it as needed again even though it is unavailable.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fallback propagated without checking readiness
- confidence: likely

## Files read
packages/diagram/src/fromData.ts
packages/diagram/src/graph.ts
packages/diagram/src/grid.ts
packages/diagram/src/headerClick.ts
packages/diagram/src/historySteps.ts
packages/diagram/src/icons.gen.ts
packages/diagram/src/icons.table.ts
packages/diagram/src/imageRelease.ts
packages/diagram/src/index.ts
packages/diagram/src/itemDrop.ts
packages/diagram/src/itemDropTarget.ts
packages/diagram/src/keyedIndex.ts
packages/diagram/src/label.ts
packages/diagram/src/labelCommands.ts
packages/diagram/src/labelDragLayer.ts
packages/diagram/src/labelTrait.ts
<!-- done: 9 findings, files read: 16 -->
