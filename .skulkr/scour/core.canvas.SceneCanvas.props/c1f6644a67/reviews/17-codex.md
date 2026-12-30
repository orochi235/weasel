## A preset can silently replace one of its own tool definitions
- where: packages/core/src/canvas/SceneCanvas/features.ts:329 (presetOwnToolPools)
- scenario: A preset lists two distinct Tool objects with the same id in its tools array, for example after spreading two tool lists. Object.fromEntries keeps the second object before mergeByKey can detect the conflict. Giving a tool id two different definitions in one preset should raise the same error as a conflicting build and tools entry.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: duplicate keys collapsed before validation
- confidence: sure

## Rotated insert copies report the bounds of the source box instead of the copied shape
- where: packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts:58 (dispatcherInsertBounds)
- scenario: Drag a circle into a container with a rotational symmetry copy at 45°. The preview commands transform the circle, so its copied geometry still has the original diameter. The gesture bounds transform the four corners of the circle's box, yielding a box about 41% wider and taller. A fit using the in-flight bounds can grow to cover empty space.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/insertPreviewCommands.ts, packages/core/src/canvas/insertPreviewExtent.ts
- size: function
- cause: source AABB transformed before measuring copy geometry
- confidence: sure

## A path edit host can supply an anchor selection reader the canvas silently ignores
- where: packages/core/src/canvas/SceneCanvas/pathEditHost.ts:19 (PathEditHost)
- scenario: A host supplies editingId, setEditingId and selectedAnchors to expose a seeded anchor selection but leaves out setSelectedAnchors. The object typechecks even though the contract requires both methods together. pathEditState treats the host as having neither method, so the seeded selection never appears.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: paired capabilities declared independently optional
- confidence: sure

## Pose picking tests the path itself for path-backed nodes
- where: packages/core/src/canvas/SceneCanvas/poseGeometry.ts:103 (containsInFrame)
- scenario: Insert a triangle whose pose is a path and configure geometry.picking as 'pose'. A click near an empty corner inside the triangle's pose box, beyond the outline slop, misses it. The public option promises the pose rectangle, but the path branch still requires a filled-region or outline hit even when scenePointQuery skips shape refinement.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/scenePointQuery.ts
- size: function
- cause: pose-box and path containment share the same pre-filter
- confidence: sure

## Disabling rotation can break a preset's ambient method
- where: packages/core/src/canvas/SceneCanvas/features.ts:293 (withoutSelectRotate)
- scenario: A preset defines ambient(options) as a method and uses this.id to give its contribution a stable id. With default rotation settings presetAmbient calls it as a method and it works. With selectTool.rotate set to false, the wrapper calls the extracted function with no receiver, so reading this.id throws instead of just filtering the rotation binding.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: wrapper drops method receiver
- confidence: sure

## Installing a dispatcher after an undefined getter result can reuse the empty version
- where: packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts:94 (createGestureSource)
- scenario: A holder whose dispatcher starts undefined reads getVersion() and gets 0. It then installs a new dispatcher, which also starts at 0. The source reports 0 again. Starting with null instead would report 1 after the same installation. A version-keyed reader cannot observe the change of source in the undefined case.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: unbound sentinel compares equal to an undefined dispatcher
- confidence: sure

## Click observers can report a node from the wrong view
- where: packages/core/src/canvas/SceneCanvas/pointerProps.ts:31 (SceneCanvasPointerProps.onDoubleClick and onClick)
- scenario: A secondary input view hides the layer containing the topmost node at the click point. Its click binding resolves against that view's layer gate and can select the node below. The onClick observer gets only the world point and repicks with the surface's own picker, so it can report the hidden top node instead. Double-click notifications use the same observer path.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useHitObserver.ts, packages/routing/src/interactions/dispatcher/channels/pointer.ts, packages/routing/src/interactions/dispatcher/gestureDispatcherOptions.ts
- size: design
- cause: observer discards the input view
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

<!-- done: 7 findings, files read: 11 -->
