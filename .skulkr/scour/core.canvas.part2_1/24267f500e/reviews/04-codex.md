## Isolated painter registration can remove built-ins process-wide
- where: packages/core/src/canvas/nodeShapeRegistry.ts:115 (createNodeShapes)
- scenario: Create a registry with `parent: null` and register a replacement under a built-in painter's id. Registration splices the original out of the shared built-in list, so existing canvases using the default registry lose that painter and disposing the replacement leaves it missing.
- evidence: read
- severity: medium
- size: function
- cause: parentless registries mutate shared built-in tiers
- confidence: sure

## Sampling a worker frame during an LOD fade returns the destination color
- where: packages/core/src/canvas/lod/lodState.ts:81 (readingLodState)
- scenario: Zoom a worker canvas so a gray box rung fades into a colored full rung, then sample an opaque part of the box at the start of the fade. The frame being displayed still has the gray box. The sampler redraws the destination rung immediately and reads its color because the read-only record exposes only the destination pick and drops all fade state.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/lod/lodWalk.ts, packages/core/src/canvas/renderWorker/sampleScene.ts
- size: design
- cause: replay record omits transition progress
- confidence: sure

## A supported null pose can throw before its painter's culling callback runs
- where: packages/core/src/canvas/paintCull.ts:64 (poseWithin)
- scenario: A custom scene uses null as a valid pose, a case explicitly supported by snapshotShape.ts. Its painter can supply bounds from node data. When paint culling is enabled, destructuring the null pose throws before the painter's bounds are consulted, so the node cannot be rendered through that path.
- evidence: read
- severity: low
- size: line
- cause: upright-box shortcut assumes a non-null pose
- confidence: sure

## A worker's old collapsed rung can suppress children after their container moves to a hidden layer
- where: packages/core/src/canvas/lod/rungsNow.ts:59 (rungsNow)
- scenario: A worker drew a group at a children-skipping rung. Hide the group's layer while a child stays on a visible layer and pick before the worker sends its next record. The worker's old rung is accepted before checking the current layer gate. The live scene walk lets the visible child through a container whose own layer is off, while the fallback pick still treats the container as collapsed.
- evidence: read
- severity: medium
- size: function
- cause: worker rung bypasses current scene gates
- confidence: likely

## An empty npm range is rejected instead of matching any version
- where: packages/core/src/canvas/kitRequirements.ts:144 (satisfiesRange)
- scenario: A contribution uses `requires: { core: '' }`, npm's empty range for any version. Negotiation reports invalid-range for a normal version such as 1.8.0, even though the documented range grammar follows npm's everyday subset.
- evidence: read
- severity: low
- size: line
- cause: empty alternative treated as a syntax error
- confidence: sure

## Files read

packages/core/src/canvas/drawnItems.fixture.ts
packages/core/src/canvas/drawnScene.fixture.ts
packages/core/src/canvas/gestureBounds.ts
packages/core/src/canvas/ghostTree.ts
packages/core/src/canvas/hostAnchor.ts
packages/core/src/canvas/hud.module.css
packages/core/src/canvas/inheritedPaints.ts
packages/core/src/canvas/inkBoxes.ts
packages/core/src/canvas/insertPreviewExtent.ts
packages/core/src/canvas/kitRequirements.ts
packages/core/src/canvas/lateContent.ts
packages/core/src/canvas/layerHover.ts
packages/core/src/canvas/layerOrder.ts
packages/core/src/canvas/layerRaster.ts
packages/core/src/canvas/layerSample.ts
packages/core/src/canvas/layerSlots.ts
packages/core/src/canvas/lod/fade.ts
packages/core/src/canvas/lod/ladder.ts
packages/core/src/canvas/lod/lodBox.ts
packages/core/src/canvas/lod/lodSkips.ts
packages/core/src/canvas/lod/lodState.ts
packages/core/src/canvas/lod/lodWalk.ts
packages/core/src/canvas/lod/rungsNow.ts
packages/core/src/canvas/mountedCanvases.ts
packages/core/src/canvas/nodeOutline.ts
packages/core/src/canvas/nodeShapeRegistry.ts
packages/core/src/canvas/nodeShapeTypes.ts
packages/core/src/canvas/onDemand.ts
packages/core/src/canvas/overChildren.ts
packages/core/src/canvas/overlaidLabel.ts
packages/core/src/canvas/overlayRoleStrokes.ts
packages/core/src/canvas/ownClip.ts
packages/core/src/canvas/paintCull.ts
packages/core/src/canvas/paintOverrides.ts
packages/core/src/canvas/paintPlace.ts
packages/core/src/canvas/paintStandIns.ts
packages/core/src/canvas/paintedCursorLayer.ts
packages/core/src/canvas/pasteOnPages.ts
packages/core/src/canvas/pasteShape.ts
packages/core/src/canvas/pathOverlay.ts
packages/core/src/canvas/pbt.fixture.ts
packages/core/src/canvas/pickIndex/nodeBroadBox.ts
packages/core/src/canvas/pickIndex/pickIndexFixture.ts
packages/core/src/canvas/pickIndex/scenePickIndex.ts

<!-- done: 5 findings, files read: 44 -->
