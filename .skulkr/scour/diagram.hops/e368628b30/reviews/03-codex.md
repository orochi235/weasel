## Pasting a connector can restore line jumps while the destination has them off
- where: packages/diagram/src/hops/install.ts:114 (installHops, pass)
- scenario: Copy a crossing pair with stored hops into a document with the hop pass installed and line jumps off, at positions that preserve its routes. The paste changes nodes without changing the document setting. The pass checks only previously deferred IDs, leaving the pasted hops to draw. The new connectors should follow the destination setting.
- evidence: read
- severity: medium
- fix: packages/diagram/src/hops/install.ts
- size: function
- cause: Off-state clearing tracks setting changes and previously locked writes but misses incoming connector data.
- confidence: sure

## Removed locked connectors can leave deferred IDs in the hop pass indefinitely
- where: packages/diagram/src/hops/install.ts:145 (installHops, pass)
- scenario: Turn on line jumps with locked connectors, then unlock and remove a deferred connector in the same edit. Its ID is absent from render order, so the incremental recompute never emits an entry for it and write never deletes it from stale. Repeating this retains deleted IDs and scans them on each edit with jumps on.
- evidence: read
- severity: low
- fix: packages/diagram/src/hops/install.ts
- size: function
- cause: Deferred IDs are retired only through entries in the computed hop map.
- confidence: sure

## A hop can draw on two legs of a narrow hairpin
- where: packages/diagram/src/hops/draw.ts:58 (placedOn)
- scenario: Route a connector through (0,0), (100,0), (100,0.4), (0,0.4), with a lower connector crossing only the first leg at (50,0). The hop at (50,0) with radius 5 also fits the second leg and falls within its 0.5-unit tolerance. The drawing adds two arcs for the single crossing.
- evidence: read
- severity: low
- fix: packages/diagram/src/hops/draw.ts
- size: function
- cause: Every segment independently claims any nearby hop.
- confidence: sure

## The incremental benchmark reports the upper middle sample as the median
- where: packages/diagram/src/hops/hops.bench.ts:25 (median)
- scenario: The commit benchmark measures ten edits. If the fifth and sixth sorted samples are 2 ms and 4 ms, it prints a median of 4 ms against the 3 ms budget. The median of the ten samples is 3 ms. The displayed dirty count uses the same calculation.
- evidence: read
- severity: low
- fix: packages/diagram/src/hops/hops.bench.ts
- size: line
- cause: Even sample counts use a single upper middle index.
- confidence: sure

## Undo can lose the deferred clear for a locked connector
- where: packages/diagram/src/hops/install.ts:173 (installHops, scene subscription)
- scenario: Enable jumps, lock the hopping connector, turn jumps off, then unlock the connector. That unlock clears its stored hop and removes its deferred ID. Undo the unlock, restoring the lock and the stored hop, then unlock again as a new edit. The subscription invalidates held routes but never restores the deferred ID, so the off-state pass leaves the restored hop visible after the second unlock.
- evidence: read
- severity: medium
- fix: packages/diagram/src/hops/install.ts
- size: function
- cause: Deferred writes survive history replay as mutable pass state without reconciliation.
- confidence: sure

## A connector data replacement can erase its hops without changing its route
- where: packages/diagram/src/hops/install.ts:128 (installHops, pass)
- scenario: With jumps enabled and a stored hop on a horizontal connector, replace its diagram data to choose the orthogonal router while keeping the same endpoints and omitting derived hops. The routes have identical points, so the candidate is skipped and the connector goes straight through the crossing until a later edit recomputes it.
- evidence: read
- severity: medium
- fix: packages/diagram/src/hops/install.ts
- size: function
- cause: Route equality skips validation of stored derived data.
- confidence: sure

## Nested specs can put the jump on the connector drawn underneath
- where: packages/diagram/src/hops/specHops.ts:38 (createSpecHops)
- scenario: In DiagramView on the main layer, list a group, then a root connector A, then the group's connector B, with the two routes crossing. Scene render order visits the group's B before the root A, while the spec step ranks A before B and adds a jump to B. The jump belongs on A under the diagram's render-order rule.
- evidence: read
- severity: medium
- fix: packages/diagram/src/hops/specHops.ts
- size: function
- cause: Spec array order substitutes for tree preorder.
- confidence: sure

## A scene with two registered edge routers can calculate hops off the rendered routes
- where: packages/diagram/src/hops/sceneEdges.ts:40 (edgePolylines)
- scenario: Register two edgeDerivePath functions with different router implementations for the same route key and use both on a live diagram. A connector that detours around another in one registry entry can be treated as straight in the hop pass. Its phantom crossing then makes the other connector jump over empty space. No single HopsOptions router table can reproduce both rendered routes.
- evidence: read
- severity: medium
- fix: packages/diagram/src/hops/sceneEdges.ts
- size: function
- cause: A scene-wide route resolver ignores the individual connector's registered path options.
- confidence: sure

## Files read

packages/diagram/src/hops/crossings.ts
packages/diagram/src/hops/draw.ts
packages/diagram/src/hops/follower.ts
packages/diagram/src/hops/hops.bench.ts
packages/diagram/src/hops/hopsAction.ts
packages/diagram/src/hops/install.ts
packages/diagram/src/hops/sceneEdges.ts
packages/diagram/src/hops/specHops.ts
packages/diagram/src/hops/types.ts
packages/diagram/src/hops/useHops.ts

<!-- done: 8 findings, files read: 10 -->
