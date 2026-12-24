## Leaving all groups while the entered group is deleted still lets undo re-enter it
- where: packages/core/src/canvas/deps/enteredGroup.ts:95 (leaveAll)
- scenario: Enter a top-level group, delete it, and call the exposed leaveAll while get() returns null. Undoing the deletion enters the group again because leaveAll kept the remembered chain. Explicitly leaving all groups should clear that chain and release its scene watcher when there are no listeners.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/deps/enteredGroup.ts
- size: line
- cause: guard checks the effective group instead of remembered state
- confidence: sure

## A canceled anchor marquee can reappear after reselecting the path
- where: packages/core/src/canvas/deps/editAnchors.ts:132 (setMarquee)
- scenario: Start a marquee through areaSelectAnchorsAction, clear the node selection while it is active, then cancel the drag. The action calls setMarquee(null), but the dep drops the cleanup because the editing id is masked. Reselect the same node and the mask lifts, exposing the old rectangle after the gesture has ended.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/deps/editAnchors.ts
- size: function
- cause: clearing is gated on an effective edit target
- confidence: sure

## A lasso can select the clipped-away portion of a node
- where: packages/core/src/canvas/deps/hitTestArea.ts:157 (regionPickQuery)
- scenario: Clip a large filled rectangle in a group to its upper-left corner. Draw a triangular intersect lasso whose bounding box covers that corner but whose triangle is confined to the lower-right side. The node hits the triangle and its box meets the clip inside the lasso's AABB, so it is selected even though the lasso misses all visible ink.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/deps/hitTestArea.ts, packages/core/src/canvas/pickWalk.ts, packages/core/src/canvas/pickReach.ts
- size: design
- cause: clip test uses a box overlap separate from the silhouette test
- confidence: sure

## A marquee can grab blank space while missing all of a text node's lines
- where: packages/core/src/canvas/deps/hitTestArea.ts:169 (regionPickQuery)
- scenario: Give a text node a short line and a small layout box with padding and visible overflow so the line sits entirely to the right of the box. Marquee the layout box and stop before the line. The contained pose box short-circuits the test even though the text painter supplies line boxes as the silhouette.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/deps/hitTestArea.ts, packages/core/src/core/geometry/regionHit.ts
- size: function
- cause: containment shortcut assumes the pose bounds enclose the silhouette
- confidence: likely

## The insert factory map accepts a factory for the wrong custom kind
- where: packages/core/src/canvas/deps/insertFactories.ts:49 (InsertNodeFactories)
- scenario: Define a factory typed for a custom kind whose extras require a members array, then register it under a different custom kind in SceneCanvas.insertNodeFactories. The bivariant string index accepts it. Inserting the registered kind through a custom binding with no members invokes the factory anyway, so reading extras.members.length throws despite the typed factory registration.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/deps/insertFactories.ts, packages/core/src/canvas/SceneCanvas/props.ts
- size: design
- cause: open index erases the correspondence between key and factory input
- confidence: sure

## Files read

packages/core/src/canvas/deps/changes.ts
packages/core/src/canvas/deps/chromeRules.ts
packages/core/src/canvas/deps/colorAt.ts
packages/core/src/canvas/deps/debug.ts
packages/core/src/canvas/deps/dispatchSources.ts
packages/core/src/canvas/deps/dispatcher.ts
packages/core/src/canvas/deps/editAnchors.ts
packages/core/src/canvas/deps/enteredGroup.ts
packages/core/src/canvas/deps/geometryProjection.ts
packages/core/src/canvas/deps/hitTestArea.ts
packages/core/src/canvas/deps/index.ts
packages/core/src/canvas/deps/ingestion.ts
packages/core/src/canvas/deps/insertFactories.ts
packages/core/src/canvas/deps/insertParent.ts

<!-- done: 5 findings, files read: 14 -->
