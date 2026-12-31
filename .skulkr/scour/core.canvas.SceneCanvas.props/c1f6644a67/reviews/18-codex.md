## Transformed insert copies report the bounds of their box instead of their geometry
- where: packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts:58 (dispatcherInsertBounds)
- scenario: Drag a line from (0, 0) to (100, 100) into a group whose copiesFromPose returns a 45° rotation about the origin. The copy draws as a vertical line at x = 0, but its reported bounds run from approximately −71 to +71 on x because the calculation includes the two off-line corners. Fitting to the gesture includes blank space past the copy.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/insertPreviewExtent.ts
- size: function
- cause: transform applied after reducing the geometry to an AABB
- confidence: sure

## Sharing a preset build makes tool conflict detection order-dependent
- where: packages/core/src/canvas/SceneCanvas/features.ts:255 (resolveFeatures)
- scenario: A and B share a build offering an eraser. C offers a different eraser and A refines C. With features [A, B, C], the shared offering counts as A's alone and the canvas mounts. With [B, A, C], the same offering counts as B's alone and mounting throws. B conflicts with C in both cases under the pairwise refinement rule. The callback can run once while its offering is still attributed to both presets.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/presetBuild.ts
- size: design
- cause: build deduplication loses preset ownership
- confidence: sure

## A preset silently discards the first of two own tools with the same id
- where: packages/core/src/canvas/SceneCanvas/features.ts:329 (presetOwnToolPools)
- scenario: Combine two plugin-provided tool lists into one preset and give distinct tools the same id. The last tool silently replaces the first in Object.fromEntries before mergeByKey sees either value. The documented single-preset conflict check throws for the same pair when one tool comes from the preset's build and one comes from its tools array.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: duplicate keys collapsed before validation
- confidence: sure

## A path-edit host can supply half of the anchor-selection contract
- where: packages/core/src/canvas/SceneCanvas/pathEditHost.ts:19 (PathEditHost)
- scenario: A host that stores anchor selection alongside its editing id implements selectedAnchors to seed the open path, but leaves out setSelectedAnchors. This typechecks and the canvas silently ignores the supplied selection because pathEditState only delegates when both methods exist. The declared type can enforce the documented requirement to give both methods or neither.
- evidence: read
- severity: low
- fix: 
- size: design
- cause: paired methods are independently optional
- confidence: sure

## Pose picking misses points inside a polygon's documented pose rectangle
- where: packages/core/src/canvas/SceneCanvas/poseGeometry.ts:104 (containsInFrame)
- scenario: Draw a triangular polygon with bounds (0, 0)–(100, 100), configure geometry.picking as 'pose' with pickTolerancePx 0, and click in an empty corner inside those bounds. scenePointQuery skips painter refinement but still calls poseContainsRotated, whose path-like branch requires the path's fill or outline to contain the point. The documented pose mode should pick anywhere inside the pose rectangle.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/scenePointQuery.ts
- size: function
- cause: pose and shape modes share path-specific containment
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
