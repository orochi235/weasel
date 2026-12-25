---
"@weasel-js/diagram": minor
---

A move that carries a hand-routed connector's waypoints with both its ends reports them marked `authored`, and `applyDiagramEdit` stores them as the edge's `waypoints`, so the rebuilt diagram keeps them.

`EdgeRoute` gains an optional `authored: true`. Without it a route is layout's, stored as `routed` with any `waypoints` cleared, since `waypoints` would win; with it the waypoints are the author's, stored as `waypoints` with `routed` cleared. `diagramLayoutOf` reports an author's waypoints the same way where layout named the edge's ports, rather than an empty route that would erase them. A host storing routes itself reads the mark.

<!-- entry: fix api -->
