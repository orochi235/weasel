## Clearing individual chain columns leaves outsiders inside a box spanning several columns
- where: packages/diagram/src/chainClusters.ts:124 (clearColumns)
- scenario: Put chain nodes A, B, C in signal order, with A and C in a cluster and a deep branch from A also in the cluster. Hang an unclustered node at level 1 from B. The box is allowed to span over B itself to preserve signal order, but it also contains the hung outsider. The B column never clears that cluster because it contains none of its members.
- evidence: read
- severity: medium
- fix: packages/diagram/src/chainClusters.ts
- size: design
- cause: column membership used in place of the box's full span
- confidence: sure

## Side edges between the same pair of nodes can cross despite dedicated tracks
- where: packages/diagram/src/chainRoutes.ts:114 (sideRoutes)
- scenario: Connect two ports on the facing edge of a chain node to two ports on one hung node in reverse physical order. For example, along the rank use ports 20 and 80 and destinations 70 and 30. Sorting the single hung node by its mean port cannot change this wiring. The opposite-direction edges share the same track, and their horizontal runs overlap or their approach segments cross.
- evidence: read
- severity: medium
- fix: packages/diagram/src/chainRoutes.ts
- size: design
- cause: opposite turns assumed disjoint after sorting nodes
- confidence: sure

## Edges through child cluster endpoints are ignored when computing a parent's entries and exits
- where: packages/diagram/src/cluster.ts:360 (expandClusterEdges)
- scenario: Put child cluster C containing A and direct member B inside P, and connect C → B. An outside edge X → P should rank against A as the entry, since the internal edge expands to A → B. The entry scan sees C as outside the flattened member set, so it also produces X → B. An outside edge P → Y likewise gets an unwanted A → Y alongside B → Y.
- evidence: read
- severity: medium
- fix: packages/diagram/src/cluster.ts
- size: design
- cause: boundary detection runs on raw endpoints against flattened membership
- confidence: sure

## Expanded cluster edges can reuse an existing edge's ID
- where: packages/diagram/src/cluster.ts:395 (expandClusterEdges)
- scenario: Give a cluster-bound edge the ID link and an ordinary edge the ID link#0, both valid distinct string IDs. Expansion emits a stand-in named link#0 and also preserves the ordinary link#0 edge. Layout maps keyed by edge ID can no longer represent both edges independently.
- evidence: read
- severity: medium
- fix: packages/diagram/src/cluster.ts
- size: function
- cause: synthetic edge IDs allocated without checking occupied IDs
- confidence: sure

## Releasing after a member is reparented reports the old order for its new parent
- where: packages/diagram/src/clusterReorder.ts:121 (clusterReorderOptions)
- scenario: Start dragging A among A, B, C in reorderable cluster P. While the gesture is open, update the scene's membership so A belongs to reorderable cluster Q with D and E. The reorder engine calculates the drop from the slots it held at press, while the commit looks up A's current parent. The callback gets Q with an order containing P's members instead of discarding the stale drop.
- evidence: read
- severity: medium
- fix: packages/diagram/src/reorder.ts
- size: design
- cause: live parent lookup paired with captured slots
- confidence: sure

## A selected connector can enable a reorder that moves no member
- where: packages/diagram/src/clusterReorder.ts:72 (stepPlan)
- scenario: In a scene-authored reorderable cluster with members A and B, add an internal connector to the cluster box's dependencies and select it. The holder lookup recognizes the connector, but the member list excludes edges. Alt+Right in an x-axis cluster passes index -1 to nudgeGap, which returns gap 1 and enables the action even though there is no member to move.
- evidence: read
- severity: low
- fix: packages/diagram/src/reorderModel.ts
- size: line
- cause: keyboard plan accepts a target absent from its members
- confidence: sure

## Files read

packages/diagram/src/chainClusters.ts
packages/diagram/src/chainRoutes.ts
packages/diagram/src/chromeColors.ts
packages/diagram/src/cluster.ts
packages/diagram/src/clusterBox.ts
packages/diagram/src/clusterFixture.ts
packages/diagram/src/clusterReorder.ts
packages/diagram/src/clusterTree.ts
packages/diagram/src/clusterUpgrade.ts

<!-- done: 6 findings, files read: 9 -->
