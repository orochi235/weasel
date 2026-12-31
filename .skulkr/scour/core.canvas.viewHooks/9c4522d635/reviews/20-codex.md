## Pixel peeling copies the same bucket once per covered pixel
- where: packages/core/src/canvas/pixelPick.ts:75 (peelPixels)
- scenario: A pixel pick with a 32 CSS px radius at DPR 2 over the interior of one filled rectangle puts roughly 16,384 pixels in one bucket. Each insert spreads the entire existing bucket, copying roughly 134 million entries synchronously before the second read, which can stall a pointer interaction. Building the bucket should take one append per pixel.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/pixelPick.ts
- size: line
- cause: repeated array copies inside the pixel loop
- confidence: sure

## Preparing a debug snapshot can leave its font registered indefinitely
- where: packages/core/src/canvas/renderDebugSnapshot.ts:66 (debugSnapshotArgs)
- scenario: A caller follows the documented warm-then-render recipe, then cancels the export while warming or abandons it when warming rejects. The module keeps the font hold even after the caller discards the arguments, and only a later snapshot call can release it.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/renderDebugSnapshot.ts
- size: design
- cause: module-owned resource with no caller cleanup
- confidence: sure

## Copied hidden dependency can acquire its parent frame twice on paste
- where: packages/core/src/canvas/sceneClipboard.ts:123 (snapshotSceneSelection)
- scenario: In a composing scene, copy two visible derived nodes in order. The first derives from a child of a hidden group, and the second derives from that group. The first source is captured as a root with a world pose but retains its stored parent id. Capturing the group afterward skips recapturing the child. Paste finds the group in the snapshot and treats the child's world pose as group-local. For a group at x=100 and child at local x=10, the pasted child ends up at x=210 plus the paste offset instead of 110 plus that offset.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/sceneClipboard.ts
- size: function
- cause: pose frame chosen before the captured subtree is complete
- confidence: sure

## Detached layer filtering removes the plane needed for descendant clips
- where: packages/core/src/canvas/sceneViewRender.ts:121 (sceneAsHierarchy)
- scenario: Put a clipping group on a layer with parallax pan 0.5 and a child on an ordinary layer above it. With a panned camera, show only the child's layer using layerVisibility in a detached view. The child still draws, but the removed layer no longer supplies the ancestor's plane to buildSceneTree, so the clip shifts to its document position. On SceneCanvas the visibility gate leaves the parent plane available to the child, so the clip stays where the camera places it.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/sceneViewRender.ts
- size: function
- cause: filtered layer list doubles as the plane registry
- confidence: sure

## Paint placed over children cannot win a pick outside the node's own hit region
- where: packages/core/src/canvas/pickWalk.ts:284 (pickWalk)
- scenario: Draw a group title above its pose with overChildren, and have the title overlap the part of a child that extends above that pose. At the overlapping point the group's ordinary shape test misses, so the walk discards it without testing the recorded title, and reports the child through the visible title. The title must be able to claim the pick independently, including when broad-phase bounds would otherwise drop its group.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/pickWalk.ts, packages/core/src/canvas/pickIndex/scenePickIndex.ts
- size: design
- cause: over-paint test depends on a base-shape hit
- confidence: sure

## Pixel picks give the center of a clipped read priority over the pointer
- where: packages/core/src/canvas/pixelPick.ts:62 (peelPixels)
- scenario: At DPR 1, pick at screen x=0.25 with a radius of 6. The renderer clamps the read to columns 0 through 6, so peeling and order resolution start around column 3. If copies of two nodes overlap in opposite orders at columns 0 and 3, the column 3 stack wins even though column 0 holds the pointer. The same displacement can spend a limited peel pass on the wrong stack.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/pixelPick.ts, packages/core/src/canvas/SceneCanvas/usePointPick.ts
- size: function
- cause: read-buffer midpoint substituted for pointer position
- confidence: sure

## Raster readback depends on the caller's WebGL pixel-pack state
- where: packages/core/src/canvas/renderSceneToPixels.ts:280 (createRasterSession)
- scenario: An application shares its WebGL2 context with the raster session and sets PACK_ALIGNMENT to 8 for its own readback. It then renders a 101 by 20 raster. The session allocates tightly packed rows but reads with the inherited alignment. GL rejects the undersized destination and the session returns a blank image. The renderer's shared-context readback already resets pack state in readRgba.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderSceneToPixels.ts, packages/renderer/src/gpu/webgl/glTargets.ts
- size: function
- cause: raw readPixels bypasses pack-state setup
- confidence: sure

## High-density raster renders keep screen-sized strokes at one output pixel
- where: packages/core/src/canvas/renderSceneToPixels.ts:85 (planPixelRender)
- scenario: Export a path with a { px: 1 } stroke at scale 2 and pixelRatio 2. The plan adds density as a transform and the session draws at DPR 1. The renderer resolves the stroke against the accumulated transform and cancels the density scale, leaving the stroke one output pixel wide. The documented contract is two output pixels. The same path affects screen-sized marker heads and dash lengths.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderSceneToPixels.ts, packages/renderer/src/draw/pathPaint.ts, packages/renderer/src/strokeLengths.ts
- size: design
- cause: output density represented only as a geometry transform
- confidence: sure

## The space between two over-children badges is treated as painted
- where: packages/core/src/canvas/scenePickSource.ts:172 (overPathOf)
- scenario: A group paints two small badges over its children, one in each upper corner. A child covers the space between them. A point inside the group and on the child between the badges hits the combined bounding rectangle, so pickWalk ranks the group above the child even though neither badge paints there.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/scenePickSource.ts, packages/core/src/canvas/pickWalk.ts
- size: design
- cause: union bounding box used as exact hit geometry
- confidence: sure

## A proposed derived node cannot resolve another proposed node
- where: packages/core/src/canvas/sceneSlotWiring.ts:70 (wireSceneSlotToScene)
- scenario: A gesture proposes two endpoint marks and a derived connector whose dependsOn names their ids. ProposedNode supports the same derivePath field as an inserted node. The paint walk inserts all three into the preview hierarchy, but the derivation is wired to scene.get, which cannot see the endpoints until commit. A connector derivation that returns null without both endpoints stays invisible during the preview. The detached walk creates the same stored-only derivation lookup.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/sceneSlotWiring.ts, packages/core/src/canvas/sceneViewRender.ts, packages/core/src/canvas/derivedPath.ts
- size: design
- cause: render hierarchy and derivation lookup read different trees
- confidence: sure

## Strict raster export misses shader compilation failures
- where: packages/core/src/canvas/renderDiagnostics.ts:57 (reportCommandLosses)
- scenario: Export a scene with strict enabled and a registered custom shader whose GLSL fails compilation, for example after a shader edit introduces an undeclared identifier. The preflight sees a GLSL source and reports no loss. The raster renderer logs the compilation error and skips the paint, and exportRegionPng returns a PNG missing that paint even though strict mode promises to reject an incomplete export.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderDiagnostics.ts, packages/core/src/canvas/renderSceneToPixels.ts, packages/export/src/regionPng.ts
- size: design
- cause: source presence counted as compilation success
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

<!-- done: 11 findings, files read: 44 -->
