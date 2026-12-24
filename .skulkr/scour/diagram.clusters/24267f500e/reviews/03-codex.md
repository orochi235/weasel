## Edges to nested clusters give their parent false entries and exits
- where: packages/diagram/src/cluster.ts:360 (expandClusterEdges)
- scenario: Put node A and subcluster C containing B inside parent P. Add A → C and P → Z. A → C expands to A → B, but P → Z expands from both A and B because the exit scan only recognizes raw leaf-to-leaf edges. B should be the sole exit of P.
- evidence: read
- severity: medium
- size: function
- cause: entry and exit detection runs on unexpanded endpoints
- confidence: sure

## A chain subcluster can enclose a sibling node
- where: packages/diagram/src/chainClusters.ts:124 (clearColumns)
- scenario: Set the chain to [L]. Connect L → A → D → B and put A and B in cluster C. Put L, C and D in enclosing cluster P. A and B hang at levels 1 and 3, with D at level 2 in the same column. P contains L, so all of P's members are fixed when clearing C. The later pass for P only moves nodes outside P. The final box for C encloses D, even though D is C's sibling and can be moved outside C while remaining inside P.
- evidence: read
- severity: medium
- size: function
- cause: ancestor protection also protects sibling nodes
- confidence: sure

## Side tracks for a shared port can cross in edge declaration order
- where: packages/diagram/src/chainRoutes.ts:80 (turning)
- scenario: Two wires leave the same chain port and go toward increasing rank to two hung nodes, with the nearer destination's edge declared first. Both sort keys are equal, so the near wire turns on track 1 and the far wire on track 2. The far wire's sideways run crosses the near wire's final approach. For example, use port ranks 0, 100 and 200 and a 36-unit cross gap. Giving the far wire track 1 and the near wire track 2 avoids that crossing.
- evidence: read
- severity: medium
- size: line
- cause: no destination tie-break for shared source ports
- confidence: sure

## Authored side routes consume automatic chain tracks
- where: packages/diagram/src/chainRoutes.ts:45 (sidesOf)
- scenario: Give a side edge facing ports and hand-authored waypoints, then run chain layout with a small node gap. The edge is counted as an automatic sideways track, so layout can move the whole hung band farther out and space the remaining automatic routes around a track the scene never writes. Only edges eligible for automatically assigned waypoints should reserve those tracks.
- evidence: read
- severity: low
- size: line
- cause: side-track eligibility ignores authored route ownership
- confidence: sure

## Reorder accepts an excluded container title as a keyboard operand
- where: packages/diagram/src/clusterReorder.ts:72 (stepPlan)
- scenario: Select the title child of a horizontal reorderable container with two ordinary children and press Alt+Right. The title can resolve to the container as its target, but the title is absent from its reorderable member list. Index -1 makes nudgeGap return gap 1, then moveItems ignores the invalid index and the action reports the unchanged member order. The action should be disabled for the excluded title.
- evidence: read
- severity: low
- size: line
- cause: missing membership check before computing the nudge
- confidence: likely

## A branch in a skipped chain column remains inside the cluster box
- where: packages/diagram/src/chainClusters.ts:110 (clearColumns)
- scenario: Lay out the explicit chain [A, B, C], with A and C in a cluster and two-step branches from A and C also in that cluster. Attach an unrelated one-step branch D to B. The cluster's box spans A to C and reaches past level 1. B is deliberately kept in the signal order, but D also lands inside the box because the cleanup visits only clusters with a member in D's column. D can move outward without changing the signal order.
- evidence: read
- severity: medium
- size: function
- cause: column clearing ignores gaps in a cluster's column span
- confidence: sure

## Expanded cluster edges can share an ID with an original edge
- where: packages/diagram/src/cluster.ts:395 (expandClusterEdges)
- scenario: Give a cluster-to-node edge ID wire and an unrelated leaf-to-leaf edge ID wire#0, as an importer or host with its own edge IDs can do. The input IDs are distinct. Expansion produces two edges named wire#0, so consumers that key by edge ID can conflate them. The expanded ranking graph should retain unique edge identities.
- evidence: read
- severity: low
- size: function
- cause: generated IDs share the caller's unchecked namespace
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
