## Minimap fit includes children suppressed by a consuming node
- where: packages/minimap/src/minimapMath.ts:85 (sceneLeafBounds)
- scenario: A visible mark with `consumesChildren: true` paints a result near the origin, and an operand child lies far away. The scene renderer suppresses the operand, but the minimap fit unions its bounds with the result, zooming out to show empty space. The fit should frame the result that reaches the screen.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unconditional child traversal
- confidence: sure

## Indicator stroke and dash stretch with a nonuniform minimap camera
- where: packages/minimap/src/minimapMath.ts:155 (computeIndicatorCommand)
- scenario: A custom fit returns scale `{ x: 1, y: 4 }`. The indicator's default one-pixel stroke is four pixels thick on horizontal edges, and its vertical dashes are four times their specified length. The CSS-pixel style should hold on both axes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: world stroke lengths compensated by only the X scale
- confidence: sure

## Standalone minimap leaves touch drags and pinches to the browser
- where: packages/minimap/src/useMinimapInput.ts:90 (useMinimapInput)
- scenario: A user drags a finger across a default standalone minimap on a scrollable page. The dispatcher listens for touch pointers, but its canvas has neither the kit's input attribute nor a touch-action rule. The browser can scroll the page and cancel the pointer sequence before the minimap pans. Native pinch can likewise preempt minimap zoom.
- evidence: read
- severity: medium
- fix: packages/minimap/src/MinimapCanvas.tsx, packages/core/src/canvas/SceneViewCanvas.tsx
- size: function
- cause: interactive canvas rendered without touch-action opt-in
- confidence: sure

## Editing an empty scene's fitted camera changes future fits
- where: packages/minimap/src/minimapMath.ts:129 (computeFitView)
- scenario: A caller gets the fit of an empty scene and sets `view.x = 100` while adjusting its local camera. The returned `View` is mutable and aliases the shared fallback, so later fits of unrelated empty scenes start at x=100. Adjusting the returned camera should affect only the caller's camera.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mutable fallback shared between calls
- confidence: sure

## Layer visibility can repaint without invalidating the fit
- where: packages/minimap/src/useFitView.ts:21 (useFitView)
- scenario: After mounting with an empty visibility map, a consumer supplies a map with an own non-enumerable `scene:background` property set to false. The renderer checks own properties and hides the background, but both maps serialize as `{}`, so the minimap still fits the hidden layer until some other fit dependency changes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: memo key uses JSON enumeration instead of the paint gate's own-property lookup
- confidence: sure

## Files read

packages/minimap/src/index.ts
packages/minimap/src/layers.ts
packages/minimap/src/minimapMath.ts
packages/minimap/src/pbt.fixture.ts
packages/minimap/src/useFitView.ts
packages/minimap/src/useMinimapInput.ts

<!-- done: 5 findings, files read: 6 -->
