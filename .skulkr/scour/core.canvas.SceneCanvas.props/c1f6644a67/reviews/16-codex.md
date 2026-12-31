## Rotated insert copies inflate the reported gesture bounds
- where: packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts:56 (dispatcherInsertBounds)
- scenario: Draw a line sloping down and right while an insert behavior supplies a 45-degree copy that turns the line vertical. The preview transforms the two endpoints and draws a vertical copy, but the reported copy bounds transform the four corners of the original line's bounding box, giving the vertical line substantial width. A view fitting to the gesture can grow into empty space. The copy's bounds should enclose its transformed geometry.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/insertPreviewExtent.ts
- size: function
- cause: transformed source AABB used as the copied geometry's AABB
- confidence: sure

## A preset silently drops the first of two different tools with the same id
- where: packages/core/src/canvas/SceneCanvas/features.ts:329 (presetOwnToolPools)
- scenario: An app combines two arrays of tool objects in one preset, and both provide different implementations of the same tool id. The last object silently replaces the first before `mergeByKey` can detect the conflict. The canvas should diagnose the two different values from the same preset, as it does when one comes from `build` and one from `tools`.
- evidence: read
- severity: low
- size: function
- cause: tool ids collapsed before conflict validation
- confidence: sure

## A path edit host can supply half of the anchor selection API and have it silently ignored
- where: packages/core/src/canvas/SceneCanvas/pathEditHost.ts:19 (PathEditHost)
- scenario: A host adds `selectedAnchors` to seed selection from its saved edit state and omits `setSelectedAnchors`. This typechecks, but `hostAnchors` in `pathEditState.ts` discards the getter and the canvas starts with its internal selection. The declared type should require both methods together or neither, as the prop contract says.
- evidence: read
- severity: low
- size: design
- cause: independently optional paired methods
- confidence: sure

## Shared preset builders lose tool ownership during refinement
- where: packages/core/src/canvas/SceneCanvas/features.ts:255 (resolveFeatures)
- scenario: Presets A and B reuse one build function that offers a tool. Preset R refines A and offers a different implementation of that id. R has a valid override over A and a conflict with B, so the canvas should throw. With A first, only A owns the shared output and R wins silently. With B first, the same presets throw. The builder can run once while each declaring preset still owns its tool offer.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/presetBuild.ts
- size: function
- cause: deduplicating build execution also drops declaring preset ids
- confidence: sure

## Pose picking still tests the path silhouette for path-shaped poses
- where: packages/core/src/canvas/SceneCanvas/poseGeometry.ts:103 (containsInFrame)
- scenario: Set `geometry.picking` to `'pose'` and use a large triangular path as a node's pose. Click well inside its pose rectangle near a corner outside the triangle and beyond the outline slop. The query skips the painter refinement, but the path branch still checks its fill and outline and rejects the hit. The documented pose mode should accept the point inside the rectangle.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/scenePointQuery.ts
- size: function
- cause: silhouette test also used for the pose-only query
- confidence: sure

## Files read

packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts
packages/core/src/canvas/SceneCanvas/features.ts
packages/core/src/canvas/SceneCanvas/geometryProps.ts
packages/core/src/canvas/SceneCanvas/ingestionProps.ts
packages/core/src/canvas/SceneCanvas/insertPreviewCommands.ts
packages/core/src/canvas/SceneCanvas/longPressProps.ts
packages/core/src/canvas/SceneCanvas/mergeLayers.ts
packages/core/src/canvas/SceneCanvas/nodeTraits.ts
packages/core/src/canvas/SceneCanvas/pathEditHost.ts
packages/core/src/canvas/SceneCanvas/pointerProps.ts
packages/core/src/canvas/SceneCanvas/poseGeometry.ts

<!-- done: 5 findings, files read: 11 -->
