## Readback uses the horizontal buffer ratio for vertical coordinates
- where: packages/core/src/canvas/readback.ts:39 (regionOnCanvas)
- scenario: A canvas with a 400 × 200 drawing buffer stretched to 200 × 200 CSS pixels maps a pointer at CSS y=75 to buffer y=150 instead of y=75, so an eyedropper samples another row. A supplied painted subregion also gets the wrong vertical offset and height.
- evidence: read
- severity: medium
- size: function
- cause: one ratio for both axes
- confidence: sure

## Tile coverage for proposed nodes omits their pose rotation
- where: packages/core/src/canvas/proposedBoxes.ts:28 (proposedBoxes)
- scenario: An insert preview proposes a long, thin rectangle turned 90° on a settled tiled layer. The live scene painter applies the pose frame through wrapNodeOutput, but the coverage pass measures the unturned rectangle. Tiles outside that horizontal strip can cover the vertical ends of the live preview.
- evidence: read
- severity: medium
- size: function
- cause: coverage bypasses the scene layer's output wrapper
- confidence: sure

## Proposing a node on a tiled layer measures existing containers before the slot's pose projection
- where: packages/core/src/canvas/proposedBoxes.ts:31 (proposedBoxes)
- scenario: A scene slot uses toPose to adjust an existing container's frame, then an insert gesture proposes a child under that container. buildSceneLayer walks the projected adapter for live output, while proposedBoxes walks the original adapter and applies toPose only to proposed nodes. The child is drawn at the projected location and the tile cutout can be opened at its old location.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/buildSceneLayer.ts
- size: function
- cause: different adapters for paint and coverage
- confidence: sure

## Reordering children can reuse a stale cached upper layer
- where: packages/core/src/canvas/sceneLayerStamps.ts:50 (createSceneLayerStamps)
- scenario: A container on a lower layer holds two overlapping children on the same upper layer. Reorder those children with setChildOrder. The touch feed reports the parent as a child-list change and the stamp code bumps its lower layer only, so the cached upper layer continues to show the old front child.
- evidence: read
- severity: medium
- size: function
- cause: child-list invalidation follows the parent's layer alone
- confidence: sure

## Group overpaint claims gaps between its commands
- where: packages/core/src/canvas/scenePickSource.ts:169 (overPathOf)
- scenario: A group paints two separated badges over a child that spans both badges and their gap. With LOD paint state recording the badges, the pick in the gap promotes the group above the visibly exposed child because commandsBox returns one enclosing rectangle.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/pickWalk.ts
- size: design
- cause: enclosing bounds are used as coverage
- confidence: sure

## Overpaint outside the base pick region never gets tested
- where: packages/core/src/canvas/pickWalk.ts:275 (pickWalk)
- scenario: A custom group painter puts an over-children badge beyond the group's pose box. Even with the badge recorded in LOD state and a full walk, a point on that badge fails the group's ordinary shape test, so the walk never asks overOf and the visible badge cannot make its group win.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/pickIndex/scenePickIndex.ts
- size: design
- cause: overpaint testing depends on a base hit
- confidence: sure

## Supplying an adapter pose lookup drops override paths
- where: packages/core/src/canvas/scenePickSource.ts:120 (scenePickSource)
- scenario: Give a mark a path override during an edit, then pick with getPose reading adapter.getWorldPose, as demonstrated in useScenePickers.index.test.tsx. For a mark without dependsOn, derivedPathOf returns null, so the walk tests the ordinary mark at the supplied pose. The same walk without getPose uses the visible override path.
- evidence: read
- severity: medium
- size: function
- cause: custom pose lookup selects a path resolver that bypasses overrides
- confidence: sure

## Paste trusts clipboard item order even when a child precedes its parent
- where: packages/core/src/canvas/sceneClipboard.ts:294 (pasteSceneSnapshot)
- scenario: A clipboard producer supplies a valid snapshot containing a group and its child with the child first. Validation accepts the acyclic parent links, then the factory returns the child before the newly minted group. Applying the returned nodes as insert ops encounters a parent that has yet to be inserted.
- evidence: read
- severity: medium
- size: function
- cause: parent-first order assumed after shape validation
- confidence: sure

## Cached parallax commands retain the old camera placement during a pan
- where: packages/core/src/canvas/sceneLayerStamps.ts:96 (sceneLayerDeps)
- scenario: Enable caching and turn off culling on a scene slot with a parallax layer whose translation follows half the camera pan. The command tree contains a plane transform that depends on view.x and view.y. A pure pan leaves this cache key unchanged, and the outer view moves the old command tree with the full camera pan instead of the layer's half-speed pan.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/buildSceneLayer.ts
- size: function
- cause: camera-dependent plane transforms keyed as camera-independent
- confidence: sure

## Pixel picking reorders an overlapping copy behind the layer content it covers
- where: packages/core/src/canvas/pixelPick.ts:55 (pixelPickEvery)
- scenario: In pixel mode, use the scene from drawnDefects.test.ts where the first child's translated copy covers its later sibling. Read at the covered point with zero tolerance. The first id frame gives the copy's id and the next gives the sibling, but the final sort by renderOrderNodes puts the later sibling last and hands it the pick.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/usePointPick.ts
- size: design
- cause: static node order replaces the painted order revealed by readback
- confidence: sure

## Files read

packages/core/src/canvas/pickReach.ts
packages/core/src/canvas/pickWalk.ts
packages/core/src/canvas/pixelPick.ts
packages/core/src/canvas/pixelRenderRect.ts
packages/core/src/canvas/pixelScale.ts
packages/core/src/canvas/planeClips.ts
packages/core/src/canvas/poseRotation.ts
packages/core/src/canvas/pressTarget.ts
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
packages/core/src/canvas/timelineFrames.ts
packages/core/src/canvas/topmostOf.ts
packages/core/src/canvas/trimOverrides.ts

<!-- done: 10 findings, files read: 44 -->
