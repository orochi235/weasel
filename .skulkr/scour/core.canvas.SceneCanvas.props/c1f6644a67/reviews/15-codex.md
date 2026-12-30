## Rotated insert copies report bounds larger than the preview
- where: packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts:58 (dispatcherInsertBounds)
- scenario: Draw a diagonal line into a container with a copy rotated 45 degrees. The copy draw command rotates the line itself, so the copied line can be vertical. Gesture bounds rotate the four corners of the diagonal line's original AABB, giving the vertical copy a nonzero width and making a consumer fitting to the gesture reserve space the preview does not occupy.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/insertPreviewExtent.ts, packages/core/src/canvas/SceneCanvas/insertPreviewCommands.ts
- size: function
- cause: transforms the AABB instead of the preview geometry
- confidence: sure

## Duplicate tool definitions in one preset silently replace each other
- where: packages/core/src/canvas/SceneCanvas/features.ts:329 (presetOwnToolPools)
- scenario: Combine two arrays of tool definitions in a preset's `tools`, with distinct definitions sharing an id such as `pen`. The last definition is mounted because `Object.fromEntries` drops the first before `mergeByKey` sees it. The same conflict already throws when the two definitions come from the preset's `tools` and `build`, under the rule that one preset cannot give a tool id two different values.
- evidence: read
- severity: low
- fix:
- size: function
- cause: duplicate ids discarded before conflict validation
- confidence: sure

## Presets sharing a build lose tool ownership during conflict resolution
- where: packages/core/src/canvas/SceneCanvas/features.ts:255 (resolveFeatures)
- scenario: Presets A and B reuse one build function that offers `pen`. Preset C offers a different `pen` and refines A alone. With features ordered A, B, C, resolution keeps A as the shared build's only owner, so C wins. With B, A, C, it keeps B as the only owner and throws. B and C offer different tools and neither refines the other in either order, so both should throw. The build can run once while its tool offerings retain both owners.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/presetBuild.ts
- size: function
- cause: build execution deduplication discards ownership
- confidence: sure

## Pose picking tests path geometry instead of the documented pose rectangle
- where: packages/core/src/canvas/SceneCanvas/geometryProps.ts:25 (SceneCanvasGeometry.picking)
- scenario: Set `geometry={{ picking: 'pose', pickTolerancePx: 0 }}` and click well inside a triangular path pose's bounding rectangle but outside its triangle. `useScenePickers` disables painter refinement, but `scenePointQuery` still calls `poseContainsRotated`, whose path branch tests the triangle. The point misses even though the documented pose rectangle covers it.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/scenePointQuery.ts, packages/core/src/canvas/SceneCanvas/poseGeometry.ts
- size: function
- cause: pose-only picking still takes the path hit-test branch
- confidence: sure

## Path edit accepts an anchor selection callback it silently ignores
- where: packages/core/src/canvas/SceneCanvas/pathEditHost.ts:19 (PathEditHost)
- scenario: Supply an edit host with `setSelectedAnchors` to mirror canvas anchor selections into a sidebar, leaving out `selectedAnchors`. The object typechecks, but `pathEditState` only delegates when both callbacks exist, so the sidebar never receives updates. The host type should enforce the documented both-or-neither contract.
- evidence: read
- severity: low
- fix: packages/path-tools/src/host/createPathEditHost.ts
- size: design
- cause: paired methods declared independently optional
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
