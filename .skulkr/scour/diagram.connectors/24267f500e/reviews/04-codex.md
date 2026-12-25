## Body connections can switch ports on release when port visibility is filtered
- where: packages/diagram/src/connectTargets.ts:209 (portFor)
- scenario: Show only the west port of a target box, approach its body from the east, and release outside snap distance of the west port. The preview routes to the west port, but the committed body end resolves against every port and jumps to the east port.
- evidence: read
- severity: medium
- fix: packages/diagram/src/edge.ts, packages/diagram/src/edgeTrait.ts
- size: design
- cause: automatic port selection uses different candidate sets in preview and rendering
- confidence: sure

## A connection can commit after its source stops being eligible
- where: packages/diagram/src/connect.ts:316 (createConnectAction)
- scenario: Start a drag on a port, hide or lock its source layer during the drag, and release over an eligible target. The action validates the destination and commits using the captured source even though that source is no longer eligible for connecting.
- evidence: read
- severity: medium
- fix: packages/diagram/src/connectTargets.ts
- size: function
- cause: the captured source is never revalidated
- confidence: sure

## An ambient port visibility predicate hides ports without making them ineligible for drops
- where: packages/diagram/src/contribution.ts:68 (createDiagramPortsContribution)
- scenario: Configure `shows: node => node.id !== 'b'` and drag from a visible port toward a port on b. The layer hides b's ports, but the connect action still snaps and commits to them. The node predicate needs to govern landing as well as affordance visibility.
- evidence: read
- severity: medium
- fix: packages/diagram/src/connectTargets.ts, packages/diagram/src/connect.ts, packages/diagram/src/portAffordance.ts
- size: design
- cause: node-level visibility is applied only by the affordance
- confidence: sure

## An unknown router key can preview with a different fallback from the committed edge
- where: packages/diagram/src/connect.ts:271 (createConnectAction)
- scenario: Override the registry's straight router, and use a router key that the registry no longer contains. Even with a matching edgeDerivePath, the preview calls the custom straight entry and the committed edge calls the built-in straight implementation.
- evidence: read
- severity: low
- fix:
- size: line
- cause: preview duplicates router fallback with different precedence
- confidence: sure

## Auto-placed nodes can overlap the port labels of other auto-placed nodes
- where: packages/diagram/src/dataContainerPlace.ts:46 (seedRows)
- scenario: Put two nodes without authored positions in a wide boxed container and give the first an outward-facing right port with a label wider than the padding. The next node starts one pad past the first node's body and covers the label. The candidate and the row advance should account for the same margins as the occupied footprints.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: seeded rows use body rectangles for candidates and cursor advancement
- confidence: sure

## Pools can grow twice for a single undersized lane
- where: packages/diagram/src/dataContainers.ts:141 (laneSizes)
- scenario: Build a 100-unit vertical pool with one lane explicitly sized 10 and one automatic lane. The minimum makes the first lane 40, but sharing subtracts 10, so layout sees a 130-unit pool. Placement shares again from 130 and grows the pool to 160. Reserving the first lane's effective 40 leaves 60 for the automatic lane and keeps the authored pool size of 100.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: automatic lane allocation budgets unclamped explicit sizes
- confidence: sure

## Pool and plain container options accept fields that their role silently ignores
- where: packages/diagram/src/dataContainers.ts:67 (resolveContainers)
- scenario: A typed pool accepts members or reorder, but membership is read only from its lanes and reorder is discarded. A typed plain container accepts lanes and axis, but its lanes are discarded and its axis is fixed to y. Role-specific variants would reject these ignored fields at the declaration.
- evidence: read
- severity: low
- fix: packages/diagram/src/dataTypes.ts
- size: design
- cause: the data type shares role-specific options between variants
- confidence: sure

## Files read

packages/diagram/src/connect.ts
packages/diagram/src/connectTargets.ts
packages/diagram/src/connectorTool.ts
packages/diagram/src/containerLadder.ts
packages/diagram/src/contribution.ts
packages/diagram/src/dataClusters.ts
packages/diagram/src/dataColors.ts
packages/diagram/src/dataContainerPlace.ts
packages/diagram/src/dataContainers.ts

<!-- done: 7 findings, files read: 9 -->
