## A cluster on the line prevents its nested clusters from clearing each other's members
- where: packages/diagram/src/chainClusters.ts:112 (clearColumns)
- scenario: Put line node L and two nested clusters A and B in a parent cluster. Give A and B a direct side edge each from L to one member, so both hang at level 1 in L's column. The parent puts both members in kept. Neither child can move the other's member and clearing the parent moves neither. The two nodes stay side by side, so their cluster boxes overlap when the node gap is smaller than the sum of their side insets, for example with nodeGap 8 and default insets.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: all members of an enclosing line cluster are fixed during child packing
- confidence: sure

## Side tracks cross when two ports feed the same pair of nodes in reverse order
- where: packages/diagram/src/chainRoutes.ts:76 (turning)
- scenario: Connect the left and right bottom ports of a line node to the right and left top ports of one hanger, respectively. inPortOrder can only move whole hangers. The two edges land in opposite turn sets and share the same track even though their horizontal runs overlap. The layout produces overlapping or crossing routes where the side track API promises separate tracks for a fan.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: track sharing assumes whole-node ordering also orders individual edge endpoints
- confidence: sure

## Internal links to nested clusters are ignored when choosing a parent's entry and exit members
- where: packages/diagram/src/cluster.ts:360 (expandClusterEdges)
- scenario: Parent P contains node A and child cluster C, which contains B. An internal edge goes from A to C and an external edge goes from P to X. The internal edge expands to A → B, but exit discovery sees the endpoint C absent from P's flattened member set and marks both A and B as exits. The layout also ranks A → X even though only B is an exit.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: entry and exit discovery only recognizes original leaf-to-leaf edges
- confidence: sure

## Expanded cluster edge IDs can collide with real edge IDs
- where: packages/diagram/src/cluster.ts:395 (expandClusterEdges)
- scenario: An edge named link goes from a one-member cluster to X, and an ordinary edge is named link#0. The expanded graph has two edges named link#0. Layout logic that keys routes or back edges by ID conflates the two connections. Both source IDs are ordinary distinct string IDs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stand-in suffixes share the input edge ID namespace
- confidence: sure

## A reorder drag can report an old sibling list against a new parent
- where: packages/diagram/src/clusterReorder.ts:121 (clusterReorderOptions)
- scenario: Start dragging A among siblings in one reorderable container, then a host update moves A to another reorderable container before release. Commit resolves A's current parent but forwards the order computed from the drag's original slots. The host receives an order containing the old container's siblings for the new container.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: commit resolves parent against live scene but uses captured slots
- confidence: likely

## Authored side routes still consume automatic tracks
- where: packages/diagram/src/chainRoutes.ts:46 (sidesOf)
- scenario: Give a chain node and its first-level hanger facing ports at different rank coordinates, and give their connecting edge authored waypoints. Chain counts the edge as a turn, allocates a track for it and emits replacement waypoints in its plan. With nodeGap 12, even this one authored edge increases the side gap to 24, although the GraphEdge contract says authored routes reserve no layout room.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: side-edge eligibility ignores authored
- confidence: sure

## Pressing the visible member in an overlap can drag a different sibling
- where: packages/diagram/src/clusterReorder.ts:52 (clusterReorderSlots)
- scenario: In a reorderable cluster, place two members with overlapping bounds and paint the later member on top. Press the overlapping part of the top member. nodeAtPoint identifies it, but clusterReorderSlots discards the picked member and supplies both sibling rectangles. The reorder action takes the first matching rectangle in axis order, so it can pick up the lower member instead.
- evidence: read
- severity: medium
- fix: packages/diagram/src/reorder.ts
- size: design
- cause: the resolved hit target is lost before slot picking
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

<!-- done: 7 findings, files read: 9 -->
