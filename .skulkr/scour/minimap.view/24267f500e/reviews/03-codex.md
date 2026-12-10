## Minimap fit includes operands that their parent consumes
- where: packages/minimap/src/minimapMath.ts:85 (sceneLeafBounds)
- scenario: Fit a custom consuming mark with a 100 × 100 result pose and an operand extending to x=5000. The renderer prunes the operand, but the fit walks it and zooms out to its bounds. The fit should frame the result pose.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: bounds walk ignores consumesChildren
- confidence: sure

## Indicator stroke and dash stretch under a nonuniform fit
- where: packages/minimap/src/minimapMath.ts:155 (computeIndicatorCommand)
- scenario: Supply a custom fit with scale { x: 2, y: 4 }. The default 2 CSS px dash is encoded as 1 world unit and drawn 4 CSS px long on vertical edges. Horizontal stroke thickness also grows to 2 CSS px. Both axes should retain the specified screen-pixel style.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: world-space stroke and dash compensated with only the x scale
- confidence: sure

## Crosshair rectangle documentation names fields the helper never returns
- where: packages/minimap/src/layers.ts:51 (CrosshairRect)
- scenario: A JavaScript consumer follows the exported type's doc comment and passes a bar's x, y, w and h to fillRect. The last two arguments are undefined, so no bar appears. The documented properties should match the returned width and height.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stale field names in public doc comment
- confidence: sure

## Detached minimap input misses the depicted point when CSS resizes its canvas
- where: packages/minimap/src/useMinimapInput.ts:86 (useMinimapInput)
- scenario: Set width and height to 200 and size the canvas to 100 × 100 through its class. A center press yields local (50, 50) and recenters at the fit camera's quarter point, although the displayed center represents (100, 100) in the view. Wheel and touch zoom anchors have the same mismatch.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: input uses displayed content-box coordinates directly in a camera sized from the drawing buffer's logical dimensions
- confidence: sure

## Browser touch gestures cancel detached minimap drags and pinches
- where: packages/minimap/src/useMinimapInput.ts:90 (useMinimapInput)
- scenario: Drag a finger across the detached minimap in a scrollable page with default touch styles. The canvas is a read-only SceneViewCanvas without the input surface's touch-action rule, so the browser can take over for page scrolling and send pointercancel. The minimap should keep the drag or two-finger pinch it advertised.
- evidence: read
- severity: medium
- fix: packages/minimap/src/MinimapCanvas.tsx, packages/core/src/canvas/SceneViewCanvas.tsx
- size: function
- cause: dispatcher mounted on a canvas that still permits native touch panning and zooming
- confidence: sure

## An unrelated minimap render discards pending wheel zoom
- where: packages/minimap/src/useMinimapInput.ts:45 (useMinimapInput)
- scenario: Apply onMainViewChange in a React transition, then let an urgent pointer or scene update commit the minimap with its old mainView. The next wheel sample starts at the old scale because the layout effect cleared the first sample's write. Successive samples should compound until the parent supplies a new authoritative view.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pending camera write reset on every commit regardless of the mainView prop
- confidence: sure

## A layer can disappear from painting while remaining in the cached fit
- where: packages/minimap/src/useFitView.ts:21 (useFitView)
- scenario: Replace an empty visibility record with one containing a nonenumerable own property `scene:notes` set to false. The renderer reads that own property and hides the layer. Both records serialize as {}, so the fit stays centered on the now-hidden notes until another dependency changes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cache key serializes enumerable properties while the visibility gate reads all own properties
- confidence: sure

## An infinite property-run override bypasses the default and timeout calculation
- where: packages/minimap/src/pbt.fixture.ts:6 (runs)
- scenario: Set WEASEL_PBT_RUNS=1e309. Number converts it to Infinity, the positive check accepts it, and the fixture hands the suite both an unbounded run count and an infinite timeout. A run-count override should resolve to a finite positive integer or fall back to the supplied count.
- evidence: read
- severity: low
- fix:
- size: line
- cause: positivity check accepts nonfinite and fractional counts
- confidence: sure

## Files read

packages/minimap/src/index.ts
packages/minimap/src/layers.ts
packages/minimap/src/minimapMath.ts
packages/minimap/src/pbt.fixture.ts
packages/minimap/src/useFitView.ts
packages/minimap/src/useMinimapInput.ts

<!-- done: 8 findings, files read: 6 -->
