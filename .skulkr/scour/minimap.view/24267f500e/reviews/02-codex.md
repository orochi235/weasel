## Consumed operands expand the minimap fit beyond the visible result
- where: packages/minimap/src/minimapMath.ts:85 (sceneLeafBounds)
- scenario: A Boolean intersection mark consumes a large operand and paints a small overlap → the renderer skips the operands, but the fit includes their boxes and makes the visible result much smaller than it should be.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: box collection descends into consumed children
- confidence: sure

## A stretched minimap distorts the indicator's CSS-pixel stroke and dash
- where: packages/minimap/src/minimapMath.ts:155 (computeIndicatorCommand)
- scenario: A supported custom fit returns scale { x: 2, y: 4 } → the default 2 px dash becomes 4 px on vertical edges, and the default 1 px stroke becomes 2 px thick on horizontal edges. Both edges should keep the requested pixel dimensions.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stroke and dash compensate for only the horizontal scale
- confidence: sure

## The browser can take over touch drags and pinches on a detached minimap
- where: packages/minimap/src/useMinimapInput.ts:90 (useMinimapInput)
- scenario: On a phone, drag the detached minimap inside a scrollable page or pinch it on a page that allows pinch zoom → its dispatcher listens for pointer events, but the canvas still has the browser's default touch-action. The browser can scroll or zoom the page and cancel the pointer sequence before the minimap finishes moving the main camera.
- evidence: read
- severity: medium
- fix: packages/minimap/src/MinimapCanvas.tsx, packages/core/src/canvas/SceneViewCanvas.tsx
- size: function
- cause: pointer input is wired to a surface without the kit's input touch-action
- confidence: sure

## An unrelated minimap commit discards a pending camera write
- where: packages/minimap/src/useMinimapInput.ts:45 (useMinimapInput)
- scenario: The host defers onMainViewChange updates in a React transition while another part of the scene changes synchronously. After a wheel sample, the minimap commits the scene update while mainView still holds the old camera. The next wheel sample starts from that old camera again, losing the first zoom step. It should compound with the pending write until the host publishes a camera change.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pending camera is cleared on every commit
- confidence: sure

## The deep property-test override accepts an infinite run count
- where: packages/minimap/src/pbt.fixture.ts:6 (runs)
- scenario: Set WEASEL_PBT_RUNS=1e309 in a deep run → numeric conversion produces Infinity, so a passing property receives an unbounded run count and timeoutFor also returns Infinity. An invalid override should leave the finite default in effect or fail immediately.
- evidence: read
- severity: low
- fix:
- size: line
- cause: run count is checked for positivity only
- confidence: likely

## Resizing the detached minimap with CSS offsets pointer navigation
- where: packages/minimap/src/useMinimapInput.ts:86 (useMinimapInput)
- scenario: Give the minimap width={200} and a class that sets its CSS width to 100 px. Clicking the displayed center yields local x=50, which the fit camera interprets in the 200 px drawing space. The main camera recenters on the point drawn a quarter of the way across, and two-finger zoom has the same mismatch because its centroid comes through the dispatcher's default local mapping.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: element CSS coordinates are used directly as drawing coordinates
- confidence: sure

## A fitted parallax layer can paint outside the minimap
- where: packages/minimap/src/minimapMath.ts:128 (computeFitView)
- scenario: Fit a scene whose only visible mark sits far from the origin on a layer with zero parallax pan. The fit pans toward the mark's world bounds, but the renderer ignores that pan for the layer. The mark can remain entirely offscreen instead of appearing in the fitted minimap.
- evidence: read
- severity: medium
- fix: packages/minimap/src/MinimapCanvas.tsx, packages/minimap/src/createMinimapContribution.ts
- size: design
- cause: fit uses one world camera while parallax rendering applies a different camera per layer
- confidence: sure

## Files read
packages/minimap/src/index.ts
packages/minimap/src/layers.ts
packages/minimap/src/minimapMath.ts
packages/minimap/src/pbt.fixture.ts
packages/minimap/src/useFitView.ts
packages/minimap/src/useMinimapInput.ts
<!-- done: 7 findings, files read: 6 -->
