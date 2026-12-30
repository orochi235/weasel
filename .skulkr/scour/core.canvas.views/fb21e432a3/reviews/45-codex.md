## Replacing the published refs leaves the old refs populated
- where: packages/core/src/canvas/Canvas.tsx:212 (usePublishedRefs)
- scenario: Mount with one helpers ref and replace it with another while the canvas stays mounted. The insertion effect advances the shared last-values ref before the old layout cleanup runs. The cleanup compares the old ref's helpers with the new helpers object, so the old ref keeps a stale canvas handle even after unmount.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cleanup compares against a later publication
- confidence: sure

## The cursor HUD reports display ticks as canvas frames
- where: packages/core/src/canvas/CursorCoordsHud.tsx:59 (CursorCoordsHud)
- scenario: Leave a demand-painted SceneCanvas idle with the cursor HUD enabled. The renderer has no frames to paint, but the recurring animation frame callback increments the FPS counter and reports the display refresh rate as the canvas frame rate.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas.tsx
- size: function
- cause: counts animation callbacks instead of paint notifications
- confidence: sure

## Custom painter matching stays cached when a node changes pose
- where: packages/core/src/canvas/NodeShape.ts:107 (findNodeShape)
- scenario: Register a high-priority painter whose matches predicate accepts a rectangle above a width threshold. Resize a node across the threshold without changing its data or kind. Both poses use the same rect slot and the lookup serves the old result, so the painter fails to enter or leave as its predicate dictates.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: painter cache omits pose
- confidence: sure

## Derived view cameras never notify camera subscribers
- where: packages/core/src/canvas/CanvasView.tsx:149 (CanvasView)
- scenario: Subscribe through cameraRef on a loupe whose view is derived from the surface camera. Pan the surface. The loupe paints through its new camera and getView reads the new value, but the camera subscriber receives nothing. The controlled announcement path only publishes concrete view props, so a watcher also misses changes to an aim-held camera.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useViewAim.ts, packages/core/src/canvas/useCanvasView.ts
- size: design
- cause: derived cameras have no notification path
- confidence: sure

## The pick HUD keeps hits from a layer the view has stopped drawing
- where: packages/core/src/canvas/SceneCanvas.tsx:176 (SceneCanvasInner)
- scenario: Leave the pointer over a rectangle and hide its layer through the SceneCanvas layerVisibility prop. The view's picker now excludes the rectangle, but the HUD keeps displaying it until the pointer or camera moves. The HUD only receives the scene version, which a view-local visibility prop change does not increment.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/DevHuds.tsx, packages/core/src/canvas/useHudPointer.ts
- size: function
- cause: HUD invalidation omits view-local picking state
- confidence: sure

## A rotated ancestor displaces the gesture refusal from its pointer
- where: packages/core/src/canvas/GestureReason.tsx:129 (placeFixedAt)
- scenario: Mount a SceneCanvas inside a wrapper rotated 30 degrees and drag onto a target that publishes a reason. The positioning probe moves along both local axes at once. Treating its client delta as two independent scale factors leaves the tag displaced from the pointer, with the error growing as the pointer moves away from the wrapper origin.
- evidence: read
- severity: low
- fix:
- size: function
- cause: scalar inverse for an axis-mixing CSS transform
- confidence: sure

## Canvas theme watches stop at the first foreign-document ancestor
- where: packages/core/src/canvas/accentColor.ts:57 (themeScopeOf)
- scenario: Render a canvas into a same-origin iframe through a React portal, then switch a theme class on its iframe wrapper. The wrapper belongs to the iframe's Element realm, so the watch omits it. The stylesheet and tree observers also watch the outer document. Idle canvas chrome keeps the old color after the class change.
- evidence: read
- severity: low
- fix:
- size: function
- cause: global DOM constructors and document used for a foreign element
- confidence: sure

## Adapter picking applies the inherited frame twice to a derived path
- where: packages/core/src/canvas/adapterPickSource.ts:122 (adapterPickSource)
- scenario: Pick a derived shape nested under a rotated group on a bare adapter with composePose. The derivation reads its dependencies at their composed world poses. The adapter pick source pairs that path with the fully composed pose, so the silhouette applies the parent frame again. The paint walk removes the inherited frame from the path before drawing, leaving the visible shape and the hit region in different places.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: derived path and picking pose carry the same inherited frame
- confidence: sure

## Adapter pick candidates can throw when reading class-backed nodes
- where: packages/core/src/canvas/adapterPickSource.ts:62 (adapterPickSource)
- scenario: Use a class-backed adapter node as supported by the adapter pick tests, with its layer exposed by a getter over a native private field. The traversal reads the getter on the original node successfully. The hit walk reads layer on the prototype-backed candidate, which becomes the getter receiver and fails the private-field brand check.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inherited getters run against the candidate receiver
- confidence: sure

## Point picking drops the derived path before asking a painter about ink
- where: packages/core/src/canvas/NodeShape.ts:284 (shapeCoversPoint)
- scenario: Register a painter for a derived connector whose ink callback consults the resolved path to describe the stroke it paints. Pick a point just inside that visible stroke. The silhouette gets the resolved path, but the ink callback receives no path and cannot describe the stroke, so the grab region differs from the painted one.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: point picking omits derivedPath from the ink context
- confidence: sure

## Rebuilding a tiled scene layer with a new post-processor keeps old pixels
- where: packages/core/src/canvas/buildSceneLayer.ts:277 (buildSceneLayers)
- scenario: Bake a tiled layer, then rebuild the same layer with a postProcess callback that colors its output differently. Keep the same scene, tile settings and collapse threshold. The tiles keep their previous pixels because the tile dependency key only records the collapse threshold and the scene damage feed has no change to report.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: tile invalidation omits postProcess
- confidence: sure

## Files read

packages/core/src/canvas/Canvas.tsx
packages/core/src/canvas/CanvasView.tsx
packages/core/src/canvas/CursorCoordsHud.tsx
packages/core/src/canvas/DrawCanvas.tsx
packages/core/src/canvas/GestureReason.module.css
packages/core/src/canvas/GestureReason.tsx
packages/core/src/canvas/ModalityHud.tsx
packages/core/src/canvas/NodeShape.ts
packages/core/src/canvas/PickHud.tsx
packages/core/src/canvas/SceneCanvas.tsx
packages/core/src/canvas/SceneViewCanvas.tsx
packages/core/src/canvas/SurfaceCanvas.tsx
packages/core/src/canvas/ViewMarker.tsx
packages/core/src/canvas/accentColor.ts
packages/core/src/canvas/adapterDerivedPath.ts
packages/core/src/canvas/adapterPickSource.ts
packages/core/src/canvas/adapterWorldPose.ts
packages/core/src/canvas/affordanceAt.ts
packages/core/src/canvas/alphaChanges.ts
packages/core/src/canvas/ambientContributions.tsx
packages/core/src/canvas/bestHitPicker.ts
packages/core/src/canvas/boxScene.fixture.ts
packages/core/src/canvas/buildSceneLayer.ts

<!-- done: 11 findings, files read: 23 -->
