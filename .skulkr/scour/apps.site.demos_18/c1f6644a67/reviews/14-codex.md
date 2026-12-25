## Ripple falloff is undefined inside the advancing ring
- where: apps/site/demos/customShaderPrograms.ts:39 (RIPPLE_FRAG main)
- scenario: Click the ripple image and let the ring expand. Pixels closer to the click than the current radius pass a negative base to GLSL pow, which has undefined results even with exponent 2. The WGSL shader repeats the expression at line 97. Both should square the signed distance by multiplying it by itself so the falloff works on either side of the ring.
- evidence: read
- severity: medium
- size: line
- cause: negative base passed to shader pow
- confidence: sure

## NURBS readout counts control polygon edges as curve segments
- where: apps/site/demos/curveLab/ReadoutHud.tsx:43 (computeStats)
- scenario: Select Near-circle. The four control points define one clamped cubic NURBS knot span, but the NURBS panel reports three segments. The readout should count the actual spans or label the shared anchor intervals separately.
- evidence: read
- severity: low
- size: function
- cause: shared anchor count used as a representation-specific segment count
- confidence: sure

## Shrinking the flick stage after landing can leave the block unreachable
- where: apps/site/demos/animation/FlickSnapPanel.tsx:153 (FlickSnapPanel)
- scenario: Land the block at x = 540 on the 600 px stage, then shrink the stage to 300 px. The resize callback only refits an active flight, so the settled block remains outside the canvas. This canvas enables pick and move and offers no hand tool to recover it. Resize should keep the settled block within the available grid cells.
- evidence: read
- severity: medium
- size: function
- cause: resize correction only exists during a flight
- confidence: sure

## Ending a flick leaves its coast timer scheduled
- where: apps/site/demos/animation/FlickSnapPanel.tsx:112 (flickToGrid)
- scenario: Release the block and leave the demo within 180 ms. Cleanup cancels the physics handle and clears the flight ref, but the browser retains the timer and its captured flight until it runs. Catching the block to start another drag can likewise leave the old timer queued. Clear the coast timer when that flight ends or unmounts.
- evidence: read
- severity: low
- size: function
- cause: coast timeout has no cancellation handle
- confidence: sure

## Coincident open endpoints become permanently linked during a drag
- where: apps/site/demos/curveLab/curveScene.ts:62 (withAnchorAt)
- scenario: In the default preset, drag the first anchor from (60, 220) exactly onto the last at (340, 220) and then keep dragging. The next update sees equal endpoints and moves both. Even releasing there hides the last anchor's handle on the next press. An open preset should let the endpoints separate again, with paired movement reserved for the closed-loop preset.
- evidence: read
- severity: low
- fix: apps/site/demos/curveLab/RepresentationPanel.tsx
- size: design
- cause: geometric coincidence doubles as persistent seam state
- confidence: sure

## Flick coast duration ignores the animator's pause and speed controls
- where: apps/site/demos/animation/FlickSnapPanel.tsx:112 (flickToGrid)
- scenario: Flick the block and hit Pause on the demo's shared animator before the 180 ms coast ends. The wall-clock callback still selects a cell and switches the paused coast into a spring, so resuming skips the rest of its coast. Slowing the animator likewise gives the coast less simulated time to travel. The retarget should run after 180 ms on the same clock as the coast.
- evidence: read
- severity: medium
- size: function
- cause: phase transition runs on wall time instead of the animator clock
- confidence: sure

## Crisp layer export can print dots in the barcode's quiet zone
- where: apps/site/demos/ditherDemoExport.ts:97 (exportPage)
- scenario: Leave the method on Bayer and Keep marks crisp on Layer, then set Threshold to 160. The art render's opaque white background includes the barcode and its quiet zones. The highest Bayer cutoff is 280, so some white pixels become ink there. OR-ing the marks mask adds bars but cannot remove that ink. The separated marks should keep their blank quiet zones even when the art dithering threshold is raised.
- evidence: read
- severity: medium
- size: function
- cause: art pass dithers blank space under the marks before masks are combined
- confidence: sure

## The oscillator's current-value dot is offset from its trace
- where: apps/site/demos/effectChartPictures.ts:49 (oscillator)
- scenario: As the radius passes through the middle of its swing, the trace at the dot's x coordinate represents a value 62.5 ms earlier in the 64-unit preview. The marker uses the current value, so it visibly floats off the trace on the steep parts. The current sample should land at the marker's x coordinate.
- evidence: read
- severity: low
- size: line
- cause: marker and trace use different horizontal positions for the current sample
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
<!-- done: 8 findings, files read: 15 -->
