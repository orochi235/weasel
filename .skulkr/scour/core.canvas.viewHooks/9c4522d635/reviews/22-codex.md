## Pixel picking copies the entire group of equal pixels for every pixel
- where: packages/core/src/canvas/pixelPick.ts:75 (peelPixels)
- scenario: A pick with a wide configured tolerance over a solid rectangle groups every sampled pixel under one ID. Each insertion copies all earlier positions for that ID, so a 100 CSS px radius at 2× density attempts roughly 13 billion element copies before peeling the rectangle. The group can be built with one append per pixel.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: rebuilding the group on every append
- confidence: sure

## Pixel pick prioritizes the wrong overlap near a canvas edge
- where: packages/core/src/canvas/pixelPick.ts:62 (peelPixels)
- scenario: Pick at x=1.5 with a radius of 4 at 1× density. The renderer clips the read to columns 0 through 5, so peeling treats columns 2 and 3 as nearest. When copies reverse the paint order of two marks between columns 1 and 3, the farther overlap can decide the topmost result over the overlap under the pointer.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/usePointPick.ts
- size: function
- cause: using the clipped read center as the pointer
- confidence: sure

## Shape picking uses unsnapped poses in a scene with a drawn output grid
- where: packages/core/src/canvas/scenePickSource.ts:90 (scenePickSource)
- scenario: The dither demo installs a drawn-only alignment rule. A point in a mark's shifted painted edge can miss the mark, or hit its former edge, since the source reads effective poses while the renderer applies drawnPoseOf. The index must also box the snapped pose or it can still discard the correct hit.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/pickIndex/scenePickIndex.ts
- size: function
- cause: drawn quantization omitted from pick poses
- confidence: sure

## A detached view loses a hidden container layer's parallax when drawing its visible descendants
- where: packages/core/src/canvas/sceneViewRender.ts:121 (sceneAsHierarchy)
- scenario: Put a clipping group on a parallax layer and its child on a higher layer. Hide the group's layer with layerVisibility, or export only the child's layer with a camera. The group still clips its child, but paintedSceneLayers removes the group layer from the hierarchy's layer list, so buildSceneTree carries the clip from the camera world instead of the group's parallax world. Panning can move the visible child out of its clip even though it stays inside the clip in the corresponding live view.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/sceneLayerPaint.ts, packages/core/src/canvas/buildSceneTree.ts
- size: function
- cause: using the paint subset as the plane registry
- confidence: sure

## High-density raster exports shrink and misplace screen-space shaders
- where: packages/core/src/canvas/renderSceneToPixels.ts:80 (planPixelRender)
- scenario: Capture a 200 CSS px canvas at pixelRatio 2 with a custom shader whose default vertex shader covers bounds x=20, width=40 in CSS pixels. The plan gives the painter the CSS view but then scales its output through a group transform. The shader quad uses its bounds directly against the raster renderer's 400-pixel projection, so it still starts at output x=20 and spans 40 pixels. The live canvas at the same density starts it at x=40 and spans 80.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/customShader.ts
- size: design
- cause: screen-space shader geometry bypasses the scene transform
- confidence: sure

## A container's painted label cannot be picked beyond the container's pose
- where: packages/core/src/canvas/pickWalk.ts:280 (pickWalk)
- scenario: A small group displays a long default data.label using overChildren. Clicking a visible portion of the label beyond the group's pose misses the group. The over-paint test only runs after the pose hit succeeds, and the index can also exclude the group before that test. The parent's over-paint should participate in hit testing and ordering wherever it is drawn.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/pickIndex/scenePickIndex.ts, packages/core/src/canvas/scenePickSource.ts
- size: design
- cause: testing over-paint only as a rank adjustment
- confidence: sure

## Copying a derivation can paste a carried child with its parent frame applied twice
- where: packages/core/src/canvas/sceneClipboard.ts:123 (snapshotSceneSelection)
- scenario: In a composing scene a visible mark derives from a hidden translated frame and one of its children, in dependency-list order [child, frame]. Copy only the mark. The child is first captured as a carried root in world coordinates, then the frame is captured. Paste reconnects the child's captured parent to the copied frame and interprets its world coordinates as local, applying the frame translation again and changing the derivation's inputs.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: choosing pose coordinates before the capture set is complete
- confidence: sure

## Pasting into a container on a page can distort the cluster
- where: packages/core/src/canvas/sceneClipboard.ts:308 (pasteSceneSnapshot)
- scenario: Paste two separated marks into an entered group on a page with the pasteboard off and an offset that puts both beyond the same page edge. insertSite's local conversion clamps each mark independently to that edge. The marks can come back coincident even though paste placement describes one translated cluster. An envelope's children sharing the outside frame can be clamped independently as well.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/deps/insertSite.ts
- size: function
- cause: applying page placement per pose during local conversion
- confidence: sure

## Preparing a debug snapshot can leave its font registered indefinitely
- where: packages/core/src/canvas/renderDebugSnapshot.ts:66 (debugSnapshotArgs)
- scenario: Use the documented warmRender call to prepare a debug snapshot, then cancel the export or have warming reject. The module retains the font release callback until a later renderDebugSnapshot call and offers no way to release it for the cancelled export.
- evidence: read
- severity: low
- fix: same file
- size: design
- cause: module-wide font hold with cleanup tied to a later render
- confidence: sure

## Clipboard snapshots turn top-level typed arrays into plain objects
- where: packages/core/src/canvas/sceneClipboard.ts:53 (copyField)
- scenario: Use a Uint8Array for a mark's data, as permitted by Scene's generic data type and the clipboard format's documented typed-array support. Copy spreads it into a plain object with numeric keys before the snapshot replacer can encode it. Even an in-memory clone loses its array length and methods, so its painter receives the wrong type.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: treating every non-array object as a spreadable record
- confidence: sure

## A tiled preview can disappear when its displayed rung paints beyond its full rung
- where: packages/core/src/canvas/proposedBoxes.ts:29 (proposedBoxes)
- scenario: On a tiled layer with settled tiles, propose a mark whose low-detail rung draws a wide badge while its full rung draws a small mark, with the badge extending into another tile. The bounds walk supplies no LOD picker or rung, so only the small mark's tiles switch to live drawing. The live draw switches to the badge and clips its portion on the other tile away.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/buildSceneLayer.ts
- size: function
- cause: preview tile bounds and live tile paint use different rungs
- confidence: sure

## A child-derived node silently loses its derivation when pasted from JSON
- where: packages/core/src/canvas/sceneClipboard.ts:186 (omissions)
- scenario: Copy a group whose unregistered derivePose computes its bounds from its children with dependsOn: 'children', then paste through the JSON clipboard. The function is gone and sourcesOf returns an empty list for the children sentinel, so omissions accepts the group. The pasted group has its captured fallback pose and no longer follows its children. The documented derivation-not-registered omission should be reported.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: detecting derivation only through explicit source IDs
- confidence: sure

## Files read

packages/core/src/canvas/pickIndex/scenePickIndex.ts
packages/core/src/canvas/pickReach.ts
packages/core/src/canvas/pickWalk.ts
packages/core/src/canvas/pixelPick.ts
packages/core/src/canvas/pixelRenderRect.ts
packages/core/src/canvas/pixelScale.ts
packages/core/src/canvas/planeClips.ts
packages/core/src/canvas/poseRotation.ts
packages/core/src/canvas/pressTarget.ts
packages/core/src/canvas/previewLookup.ts
packages/core/src/canvas/proposedBoxes.ts
packages/core/src/canvas/proposedWalk.ts
packages/core/src/canvas/publishPreviews.ts
packages/core/src/canvas/rasterReadback.ts
packages/core/src/canvas/rasterTarget.ts
packages/core/src/canvas/rasterToPng.ts
packages/core/src/canvas/readCanvasPixels.ts
packages/core/src/canvas/readback.ts
packages/core/src/canvas/registerShaders.ts
packages/core/src/canvas/renderDebugSnapshot.ts
packages/core/src/canvas/renderDiagnostics.ts
packages/core/src/canvas/renderNeeds.ts
packages/core/src/canvas/renderSceneToPixels.ts
packages/core/src/canvas/renderSceneToPixelsTypes.ts
packages/core/src/canvas/sceneAdapter.ts
packages/core/src/canvas/sceneClipboard.ts
packages/core/src/canvas/sceneLayerPaint.ts
packages/core/src/canvas/sceneLayerStamps.ts
packages/core/src/canvas/scenePickIds.ts
packages/core/src/canvas/scenePickReads.ts
packages/core/src/canvas/scenePickSource.ts
packages/core/src/canvas/sceneShapes.ts
packages/core/src/canvas/sceneSlotWalk.ts
packages/core/src/canvas/sceneSlotWiring.ts
packages/core/src/canvas/sceneViewRender.ts
packages/core/src/canvas/sceneViewTiles.ts
packages/core/src/canvas/selectRange.ts
packages/core/src/canvas/selectionChrome.ts
packages/core/src/canvas/shownNodes.ts
packages/core/src/canvas/slopsDebugLayer.ts
packages/core/src/canvas/surfaceContribution.ts
packages/core/src/canvas/testing/stubCanvasContext.ts
packages/core/src/canvas/tileHosts.ts
packages/core/src/canvas/tiledView.fixture.ts

<!-- done: 12 findings, files read: 44 -->
