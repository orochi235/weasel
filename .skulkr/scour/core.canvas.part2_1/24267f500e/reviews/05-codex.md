## A standalone painter registry shares and can remove the default built-in painters
- where: packages/core/src/canvas/nodeShapeRegistry.ts:115 (createNodeShapes)
- scenario: Create a registry with the documented parent: null option, then register a replacement for a built-in id with replace enabled. The conflict lists include the shared built-in arrays, so replacing that painter removes it from the default registry and every existing scene, although the replacement itself belongs to the standalone registry.
- evidence: read
- severity: medium
- size: function
- cause: null parent used as default registry identity
- confidence: sure

## Deleted copying groups accumulate in the pick index
- where: packages/core/src/canvas/pickIndex/scenePickIndex.ts:147 (PickIndex.source)
- scenario: Repeatedly add and pick a group with copies, then delete it and pick again. Each group ID stays in copiers because only boxing a live non-copying node clears its ID. Even rebuilding the tree keeps the set, so it grows with deleted groups and indexedCopies keeps reporting copies after the last copying group is gone.
- evidence: read
- severity: medium
- size: design
- cause: copier membership has no removal lifecycle
- confidence: sure

## A single full rung cannot replace its children
- where: packages/core/src/canvas/lod/lodWalk.ts:182 (createLodWalk)
- scenario: Register a container painter with one rung, { id: 'full', fromPx: 0, children: 'skip' }, to draw the container in place of its children at every zoom. The walk returns null for the single full rung and visits its children anyway. Its keeps callback is also lost.
- evidence: read
- severity: medium
- size: line
- cause: single-rung shortcut ignores child policy
- confidence: sure

## Paint culling throws on a supported null pose
- where: packages/core/src/canvas/paintCull.ts:64 (poseWithin)
- scenario: A custom scene uses a null pose for a paint-only mark and supplies paintBounds returning null so the mark always paints. Null custom poses are explicitly supported by the snapshot contract. The cull destructures the pose before consulting paintBounds, throwing where the unbounded mark should render.
- evidence: read
- severity: medium
- size: line
- cause: unguarded box-field destructuring
- confidence: sure

## Hidden layers still receive pointer leave events
- where: packages/core/src/canvas/layerHover.ts:34 (layerHover)
- scenario: Mount a custom layer with both uncaptured pointer callbacks, and hide it through layerVisibility before the pointer enters the canvas. Moving across the canvas correctly skips the hidden layer, but crossing the canvas boundary still calls its leave handler, even though the layer never participated in that hover.
- evidence: read
- severity: low
- size: line
- cause: visibility gate applied only to move
- confidence: sure

## Worker LOD records can collapse a container whose layer stopped drawing
- where: packages/core/src/canvas/lod/rungsNow.ts:60 (rungsNow)
- scenario: After a worker reports a group at a skipping rung, hide its layer while a child sits on another visible layer. Before the next worker delta arrives, rungsNow accepts the old skip before asking the current layer gate. A pick can still treat the group as collapsed even though a group on a hidden layer draws no self and lets the visible-layer child through.
- evidence: read
- severity: low
- size: function
- cause: worker record bypasses current draw gate
- confidence: likely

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

<!-- done: 6 findings, files read: 44 -->
