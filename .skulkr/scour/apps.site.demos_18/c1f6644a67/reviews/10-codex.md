## Flick retarget timers survive landing and teardown
- where: apps/site/demos/animation/FlickSnapPanel.tsx:112 (flickToGrid)
- scenario: Release the block and leave the demo before the 180 ms coast delay ends. Cleanup cancels the physics and clears the flight ref, but the browser still holds the timer and its flight closure and wakes to run the callback. Ending the flight should also cancel its pending retarget.
- evidence: read
- severity: low
- fix: apps/site/demos/animation/FlickSnapPanel.tsx
- size: function
- cause: timeout handle discarded
- confidence: sure

## Curve Lab leaves invisible anchor drag targets active
- where: apps/site/demos/curveLab/RepresentationPanel.tsx:135 (RepresentationPanel)
- scenario: Turn off the Anchors overlay and drag where an anchor was drawn. The invisible exclusive region still claims the press and moves the curve. The anchor overlay and its hit regions should disappear together.
- evidence: read
- severity: medium
- fix: apps/site/demos/curveLab/RepresentationPanel.tsx
- size: line
- cause: handle registration ignores overlay visibility
- confidence: sure

## NURBS readout counts control polygon edges as curve segments
- where: apps/site/demos/curveLab/ReadoutHud.tsx:43 (computeStats)
- scenario: Select Near-circle. The NURBS panel reports three segments from its four control points, even though its clamped cubic has one nonempty knot span. The displayed segment count should describe the representation's curve.
- evidence: read
- severity: low
- fix: packages/geom/src/curves/nurbs.ts
- size: function
- cause: representation-independent anchor subtraction
- confidence: sure

## The Smooth S-curve preset opens as an arch
- where: apps/site/demos/curveLab/presets.ts:13 (CURVE_PRESETS)
- scenario: Open the default preset and inspect the NURBS panel. Its three symmetric control points produce a single quadratic arch with curvature of one sign throughout. The preset labeled S-curve should demonstrate a reversal of curvature or carry a label that matches the curve.
- evidence: read
- severity: low
- fix: apps/site/demos/curveLab/presets.ts
- size: line
- cause: symmetric three-point arch fixture
- confidence: sure

## Ripple falloff feeds negative bases to shader pow
- where: apps/site/demos/customShaderPrograms.ts:39 (RIPPLE_FRAG), apps/site/demos/customShaderPrograms.ts:97 (RIPPLE_WGSL)
- scenario: Press the ripple panel and wait for the ring to expand. Every sample inside the ring has distance less than radius, so the exponentiation receives a negative base. Shader pow has an undefined result there even for exponent 2, which can break the UV displacement and image sample. The squared distance from the ring should stay finite on both sides.
- evidence: read
- severity: medium
- fix: apps/site/demos/customShaderPrograms.ts
- size: line
- cause: pow used to square a signed distance
- confidence: sure

## Oscillator preview places the current-value dot at the wrong time coordinate
- where: apps/site/demos/effectChartPictures.ts:49 (oscillator)
- scenario: Watch the blur radius rise through its midpoint. The scope trace puts the current value at the right edge, but the highlighted dot uses that value four bitmap pixels to the left, where the trace represents a value from 62.5 ms earlier on the demo's 128-pixel bitmap. The current-value dot should sit on the trace at the same time coordinate.
- evidence: read
- severity: low
- fix: apps/site/demos/effectChartPictures.ts
- size: line
- cause: inconsistent horizontal mapping for the trace and marker
- confidence: sure

## Files read

apps/site/demos/ViewportDemo.tsx
apps/site/demos/WhiteboardDemo.tsx
apps/site/demos/animation/AnimatorWatch.tsx
apps/site/demos/animation/FlickSnapPanel.tsx
apps/site/demos/animation/cardEffects.ts
apps/site/demos/curveLab/ReadoutHud.tsx
apps/site/demos/curveLab/RepresentationPanel.tsx
apps/site/demos/curveLab/curveScene.ts
apps/site/demos/curveLab/overlays.ts
apps/site/demos/curveLab/presets.ts
apps/site/demos/customShaderPrograms.ts
apps/site/demos/diagram/shared.ts
apps/site/demos/ditherDemoExport.ts
apps/site/demos/ditherDemoScene.ts
apps/site/demos/effectChartPictures.ts

<!-- done: 6 findings, files read: 15 -->
