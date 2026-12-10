# diagram.avoid_2 — Codex single pass

Reviewed Weasel main at 8ae91537ceade8d22f17bf42201d4db12559feae. Static review of route collection, search and visibility, segment indexing, the incremental router, and spec and scene integration.

## Spec routing retains routes through an empty connector update

`packages/diagram/src/avoid/specRoutes.ts:129` returns early when there are no eligible edges, retaining both the old `held` routes and the router's committed input. When an edge is removed and later returns with the same ID, the old route can be treated as current even though the drops in between did not maintain it. Clear the route cache and commit the empty input when all eligible edges disappear.

## Avoiding connectors can run through labels on other router types

`packages/diagram/src/avoid/sceneInput.ts:85` includes only edges with the avoiding router in either edge list. Label nodes are collected independent of router, but only those belonging to these two edge lists become obstacles. A straight or orthogonal connector's label can therefore be drawn through by a neighboring avoiding connector. Include the visible labels of connectors outside the avoiding router's ownership as fixed obstacles.
