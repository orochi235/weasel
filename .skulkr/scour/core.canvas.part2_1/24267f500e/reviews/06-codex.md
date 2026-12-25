## A wildcard lower bound rejects the first prerelease
- where: packages/core/src/canvas/kitRequirements.ts:104 (parseComparator)
- scenario: A contribution requiring core `>=*` is refused by a build reporting `0.0.0-beta.1`, while `*` accepts it. The wildcard supplies no lower bound.
- evidence: read
- severity: low
- size: line
- cause: wildcard converted to release floor
- confidence: sure

## Reversing a rung fade can abruptly swap an opaque surface
- where: packages/core/src/canvas/lod/lodWalk.ts:124 (fadeNow)
- scenario: Zoom into a group that fades from a solid box to its detailed drawing, then zoom back halfway through. Reversing mirrors the elapsed time and swaps the two paints. At the midpoint both paints are opaque, so swapping their stacking order immediately replaces the top drawing in their overlap.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/lod/fade.ts, packages/core/src/canvas/buildSceneTree.ts
- size: design
- cause: reversal swaps compositing order
- confidence: sure

## Worker color sampling drops the onscreen rung transition
- where: packages/core/src/canvas/lod/lodState.ts:78 (readingLodState)
- scenario: Sample a group while the worker is fading it from its box to its children. The read-only record exposes only the target rung, so the sample draws settled children even while the box still contributes to the displayed pixel.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/lod/lodWalk.ts, packages/core/src/canvas/renderWorker/sampleScene.ts
- size: design
- cause: replay discards fade state and frame progress
- confidence: sure

## Independent painter registries can replace the global built-ins
- where: packages/core/src/canvas/nodeShapeRegistry.ts:115 (createNodeShapes)
- scenario: Create a registry with `parent: null` and register a high-priority painter under a built-in id with `replace: true`. Registration splices the built-in out of the shared array, so a different scene using only the default registry loses that painter too. Disposing the private painter leaves the built-in missing.
- evidence: read
- severity: medium
- size: function
- cause: null parent treated as global registry identity
- confidence: sure

## Ghost painters lose their view identity
- where: packages/core/src/canvas/ghostTree.ts:170 (ghostCommands)
- scenario: Drag a node whose custom rung caches its summary by `ctx.viewKey`. The normal scene walk supplies the view key, but the ghost for that same view receives no key and takes the detached-render path. Two views with different per-view summaries cannot get their own summary when painting ghosts.
- evidence: read
- severity: medium
- size: function
- cause: ghost paint context omits view key
- confidence: sure

## Pick indexes retain deleted copier ids
- where: packages/core/src/canvas/pickIndex/scenePickIndex.ts:148 (PickIndex.source)
- scenario: In a scene with an active pick index, repeatedly add and delete copying groups using fresh ids and pick between those edits. The reach tree drops deleted records without calling ownBox for them, so the copier set grows with every deleted group. Even after the last copier is removed, indexedCopies still reports copies.
- evidence: read
- severity: medium
- size: function
- cause: copier tracking has no deletion path
- confidence: sure

## A collapsed group's ghost drops the selected child its rung keeps
- where: packages/core/src/canvas/ghostTree.ts:82 (sceneGhostCtx)
- scenario: A group's coarse rung uses `keeps` to draw a selected child alongside its summary. The normal slot passes the view's selection to the ladder. Dragging or cloning the group into a ghost gives the same ladder an empty selection, so the selected child vanishes from the preview.
- evidence: read
- severity: medium
- size: line
- cause: ghost walk omits selection
- confidence: sure

## A painter's box rung can draw live children over the stand-in
- where: packages/core/src/canvas/lod/lodWalk.ts:67 (resolve)
- scenario: A custom painter declares a two-rung ladder with `box` and `full`, relying on the documented built-in box behavior. Zoom out to `box`. The default painter draws the box, but the walk still visits the children unless the custom rung repeats `children: 'skip'`. The same box rung in a node's threshold list suppresses children when it comes from the built-in ladder.
- evidence: read
- severity: medium
- size: line
- cause: reserved box behavior depends on rung source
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

<!-- done: 8 findings, files read: 44 -->
