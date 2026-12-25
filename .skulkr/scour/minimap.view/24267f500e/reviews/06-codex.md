## Live fit ignores path overrides on nodes without dependencies
- where: packages/minimap/src/minimapMath.ts:96 (sceneLeafBounds)
- scenario: Apply a path-only override to an ordinary path node, as in `packages/core/src/canvas/derivedPathCull.test.ts`. The renderer uses the replacement outline, but the live fit uses the node's pose box because it has no `dependsOn`. If the new outline extends beyond that box it can be cut off at the minimap edge.
- evidence: read
- severity: medium
- fix: packages/minimap/src/minimapMath.ts
- size: line
- cause: path lookup gated only by dependencies
- confidence: sure

## Document fit reads live geometry for derived paths
- where: packages/minimap/src/minimapMath.ts:92 (sceneLeafBounds)
- scenario: While a path operand's override shows a different outline, recompute the document fit by resizing the minimap. A boolean result can be measured from the live operand outline, so the minimap's document frame changes before any edit is committed. The pose callback only substitutes the pose. The dependency lookup still exposes the override path and data from the original scene.
- evidence: read
- severity: medium
- fix: packages/minimap/src/minimapMath.ts
- size: function
- cause: derived path lookup uses the shown scene for document fits
- confidence: sure

## Callback fits stay stale when the scene's shown poses change
- where: packages/minimap/src/useFitView.ts:28 (useFitView)
- scenario: Pass a stable fit callback that centers on a selected node using the scene's shown world pose. When a drag moves the node via a pose override, the minimap repaints the scene but keeps the old fit. Callback fits receive the live scene, yet the hook neither subscribes to its override and scroll counters for them nor invalidates the memo when those counters move.
- evidence: read
- severity: medium
- fix: packages/minimap/src/useFitView.ts
- size: line
- cause: shown-state subscriptions limited to the string policy
- confidence: sure

## Removing a detached marker leaves its drag writing to the old source
- where: packages/minimap/src/useMinimapInput.ts:117 (useMinimapInput)
- scenario: Start dragging a secondary pane's outline, then close that pane with a keyboard shortcut while the pointer is held. The next move still calls its old aim writer even though the parent has removed the marker from the mounted minimap. The live marker ref is only read at hit time, and the ongoing contribution holds the original grab and its bound writer.
- evidence: read
- severity: low
- fix: packages/minimap/src/useMinimapInput.ts, packages/minimap/src/markers.ts
- size: function
- cause: captured grab has no marker lifetime check
- confidence: sure

## Unrelated minimap commits discard pending wheel zoom
- where: packages/minimap/src/useMinimapInput.ts:55 (useMinimapInput)
- scenario: A controlled host applies camera writes in a React transition. After a wheel sample has emitted a new scale, a marker subscription forces an urgent minimap render while the host still supplies the prior view. The layout effect clears the pending view. A second wheel sample then zooms from the prior prop and can replace the first update instead of compounding with it.
- evidence: read
- severity: medium
- fix: packages/minimap/src/useMinimapInput.ts
- size: function
- cause: pending camera cleared on every local commit
- confidence: sure

## Fit measures derived paths before the renderer rotates them
- where: packages/minimap/src/minimapMath.ts:97 (sceneLeafBounds)
- scenario: In a flat scene, give a derived mark a 90-degree pose rotation and an unturned path 100 units wide and 10 units tall. In a 200 by 100 minimap with that mark dominating the scene bounds, the fit uses the 100-by-10 box. The scene view wraps the painter's output in the mark's rotation, so the resulting 10-by-100 path is too tall at the chosen scale and gets clipped. The fit should measure the path under the same pose rotation as the renderer.
- evidence: read
- severity: medium
- fix: packages/minimap/src/minimapMath.ts
- size: function
- cause: raw path bounds bypass the pose frame
- confidence: sure

## Files read

packages/minimap/src/index.ts
packages/minimap/src/layers.ts
packages/minimap/src/markers.ts
packages/minimap/src/minimapMath.ts
packages/minimap/src/pbt.fixture.ts
packages/minimap/src/useFitView.ts
packages/minimap/src/useMinimapInput.ts

<!-- done: 6 findings, files read: 7 -->
