---
"@weasel-js/diagram": major
---

Double-clicking a self-loop's automatic bend no longer commits an edit that changes nothing; `EdgeRouteState` gains a required `authored` flag.

A loop with no waypoints of its own turns through a point the router chose, and removing it brought it straight back. Removing that bend, or unpinning a segment of such a loop under `avoid`, now declines, so the double-click reaches what is under the handle; dragging it still hands the loop to the author. `EdgeRouteState.authored` says whether the stops are the author's: code that builds an `EdgeRouteState` itself sets it.

<!-- entry: breaking fix api -->
