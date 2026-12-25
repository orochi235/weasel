## A malformed prerelease requirement is accepted as a valid range
- where: packages/core/src/canvas/kitRequirements.ts:79 (parseComparator)
- scenario: A contribution declares `requires: { core: '^1.2.3-rc..1' }`. The parser accepts the empty prerelease identifier and can enable the contribution on 1.2.3. It should report an invalid range.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: unchecked prerelease identifiers
- confidence: sure

## Reversing an in-progress LOD fade abruptly changes the visible paint
- where: packages/core/src/canvas/lod/lodWalk.ts:124 (fadeNow)
- scenario: An opaque red full rung fades to an opaque blue box. One quarter through, the pixel is red with 50% blue over it. Reverse the zoom across the other hysteresis boundary then, and the complementary time puts opaque red over the blue immediately. The reversal should start from the visible blend.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/lod/fade.ts, packages/core/src/canvas/lod/lodState.ts, packages/core/src/canvas/buildSceneTree.ts
- size: design
- cause: reversal swaps compositing order
- confidence: sure

## A detached painter registry can remove a built-in from every scene
- where: packages/core/src/canvas/nodeShapeRegistry.ts:115 (createNodeShapes)
- scenario: Create an independent registry with `parent: null` and install a replacement under a built-in painter's ID with `replace: true`. Its conflict search splices the process-wide built-in or fallback list. The replacement belongs to the detached registry, so existing scenes lose the painter and disposing the replacement leaves it missing.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: null parent mistaken for default registry identity
- confidence: sure

## A moving ghost drops children the collapsed scene node keeps selected
- where: packages/core/src/canvas/ghostTree.ts:81 (sceneGhostCtx)
- scenario: A custom collapsed rung keeps its selected child using `reads.selected`. The live scene walk passes the selection from the draw envelope. When the subtree draws as a drag ghost, its walk omits that selection and the kept child vanishes.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: dropped selection in ghost walk
- confidence: sure

## Removing copy-producing groups leaves their IDs in the pick index indefinitely
- where: packages/core/src/canvas/pickIndex/scenePickIndex.ts:145 (PickIndex.source)
- scenario: Add a group with copies, pick to index it, then delete it. Its ID is only removed from `copiers` by boxing an existing node that no longer copies. Repeating with fresh IDs grows the set and leaves `indexedCopies` true after the last copier is gone, even through index rebuilds.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: copy tracking has no deletion or rebuild reconciliation
- confidence: sure

## A worker-backed pick can use a different custom rung from the one painted
- where: packages/core/src/canvas/lod/rungsNow.ts:63 (rungsNow)
- scenario: A custom ladder has a coarse rung that walks children and draws a compact title. After zooming just above the full rung's threshold, the worker stays on the coarse rung inside the hysteresis band. Since neither rung skips children, its delta omits the choice. The page recomputes the rung without hysteresis and uses the full rung's paint to test over-child hits.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/lod/lodSkips.ts, packages/core/src/canvas/lod/lodState.ts, packages/core/src/canvas/renderWorker/protocol.ts
- size: design
- cause: worker synchronization only carries skipping rungs
- confidence: sure

## The draw callback contract promises one call per node during a two-paint fade
- where: packages/core/src/canvas/nodeShapeTypes.ts:73 (SceneViewDrawOne)
- scenario: A consumer wraps `defaultDrawOne` with paint accounting that assumes the documented single call. With a custom ladder fading between two rungs that walk children, `paintAt` invokes the callback for both rungs in one visit. The callback contract should describe both calls.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: callback documentation predates rung fades
- confidence: sure

## Hiding an already-hovered HUD layer leaves its widget hovered
- where: packages/core/src/canvas/layerHover.ts:29 (layerHover)
- scenario: Hover a widget in a HUD layer, hide the layer with the pointer still on the canvas, then move away from the widget within the canvas. The layer receives neither the new move nor a leave, so its hover state and consumer hover effects remain active. Removing the layer can prevent even the later canvas leave from reaching it.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/Canvas.tsx
- size: function
- cause: hover delivery has no visibility or removal transition
- confidence: sure

## With an explicit layer order, a duplicate layer ID receives hover on both instances
- where: packages/core/src/canvas/layerHover.ts:28 (layerHover)
- scenario: Supply two layer instances with the same ID and put that ID in the explicit order. The paint resolver selects the last instance, while the hover loop accepts both and can trigger the first instance's hover side effects even though its content is absent.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: membership tested per instance instead of resolving the painted stack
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

<!-- done: 9 findings, files read: 44 -->
