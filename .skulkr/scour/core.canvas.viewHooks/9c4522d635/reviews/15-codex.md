## Geometry picks can return children that a container consumes
- where: packages/core/src/canvas/pickWalk.ts:278 (pickWalk)
- scenario: A group with consumesChildren draws its own aggregate paint. A scene-backed area test through sceneToAdapter supplies no LOD state and can return the swallowed child when its stored geometry intersects the marquee. The render walk never paints that child.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: ancestor suppression checked only through view LOD
- confidence: sure

## A reused preview slot retains the preceding handle's data baseline
- where: packages/core/src/canvas/publishPreviews.ts:49 (publishPreviews)
- scenario: Two in-flight handles preview the same node's data. When the first commits and leaves, the second becomes the winner without an intervening frame without data. Its patch is computed from the first handle's baseline, so a field already changed in the committed node can be spuriously reverted during the second preview.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview baseline keyed by node alone
- confidence: sure

## Far edges can include scene content in the promised padding
- where: packages/core/src/canvas/renderSceneToPixels.ts:85 (planPixelRender)
- scenario: A source rectangle 10.6 units wide at scale 1 produces an 11-pixel output, and a filled shape continuing across the source's right edge can paint past x=10.6. The command list has no source-rectangle clip, so the rounded-up band can contain the shape instead of the specified background or transparency.
- evidence: read
- severity: low
- fix:
- size: function
- cause: culling without a source rectangle clip
- confidence: sure

## A failed synchronous resource load bypasses render diagnostics
- where: packages/core/src/canvas/renderDiagnostics.ts:85 (settleReporting)
- scenario: A custom loader declared to return a promise throws while starting a load. The exception escapes items.map before allSettled runs, later loads never start, and the failing item never reaches diagnose.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: eager loader invocation outside promise settlement
- confidence: sure

## Sparse adopted ID tables skip vacant numbers before the highest adopted ID
- where: packages/core/src/canvas/scenePickIds.ts:57 (createScenePickIds)
- scenario: A worker starts by adopting only nodes from one portion of a scene, including a node with a high pick ID. As subsequent nodes are first painted, allocation starts beyond that high ID instead of using the vacant slots, and can trigger a scan of the entire sparse range much earlier than the number of live nodes warrants.
- evidence: read
- severity: low
- fix:
- size: function
- cause: array length used as allocation watermark
- confidence: sure

## Pixel picks lose the actual paint order of overlapping copies
- where: packages/core/src/canvas/pixelPick.ts:55 (pixelPickEvery)
- scenario: A group has an earlier red sibling and a later blue sibling. A translated copy of red overlaps authored blue at the sampled pixel. The ID passes find red first and blue after excluding red, but the final scene-order sort puts blue on top. At that point the copy is the last paint and red should rank above blue.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/usePointPick.ts
- size: design
- cause: tree order replaces ID-frame occlusion order
- confidence: sure

## Proposed tile coverage drops cross-plane placement
- where: packages/core/src/canvas/proposedBoxes.ts:35 (proposedBoxes)
- scenario: A proposed child under a clipping or copying parent on a different parallax plane is drawn with the parent's clip or copy carried into the child's plane. The coverage walk disables the camera, so it computes bounds with the parent in document coordinates. Where those bounds are smaller or elsewhere, the tile's live overlay can miss the proposal.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/buildSceneLayer.ts
- size: function
- cause: coverage and live walks use different plane maps
- confidence: likely

## Tiled views infer built-in bounds for a custom painter
- where: packages/core/src/canvas/sceneViewTiles.ts:60 (createSceneViewTiles)
- scenario: A detached tiled view supplies a custom drawOne that paints beyond its nodes' poses and omits paintBounds. The actual draw can reach neighboring tiles, but the tile source measures the built-in shape. Moving or removing a node can leave the neighboring baked ink stale, or the source's bounded extent can exclude that ink entirely.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/reach/tileDamage.ts
- size: function
- cause: tile damage assumes default painter geometry
- confidence: likely

## Selection and hidden-node cache keys can collide
- where: packages/core/src/canvas/sceneLayerStamps.ts:96 (sceneLayerDeps)
- scenario: A scene imports nodes with IDs a, b, and a single ID containing a newline between a and b. Hiding the first two for a gesture and then hiding only the third produces the same stamp string. A cached layer can keep painting the frame with the wrong nodes suppressed. The same collision applies to the selection stamp for a folded container.
- evidence: read
- severity: low
- fix:
- size: line
- cause: delimiter-based encoding of unrestricted IDs
- confidence: sure

## The canvas test stub leaves new prototype properties behind
- where: packages/core/src/canvas/testing/stubCanvasContext.ts:49 (stubCanvasContext)
- scenario: In jsdom without pointer capture, install and tear down the stub. Teardown sets the two methods to undefined as own properties. A later test checking for pointer capture with the in operator sees support that did not exist before the stub.
- evidence: read
- severity: low
- fix:
- size: function
- cause: restoring values without restoring property presence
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
