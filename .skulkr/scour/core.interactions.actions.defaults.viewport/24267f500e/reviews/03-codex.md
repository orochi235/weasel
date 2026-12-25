## Axis-locked wheel and key zoom can move the locked axis
- where: packages/core/src/interactions/actions/defaults/viewportZoom.ts:175 (createViewportZoomAction)
- scenario: Configure x-only zoom with a maximum of 2 and supply a view whose y scale is 3, for example from a saved camera. A wheel sample or keyboard zoom clamps y to 2 and shifts y about the focal point. The option promises to preserve both y scale and y translation, as the Fit Content branch does.
- evidence: read
- severity: medium
- fix: packages/core/src/core/viewport/zoomAt.ts, packages/core/src/interactions/actions/defaults/touchZoom.ts
- size: function
- cause: a neutral axis multiplier still applies the clamp
- confidence: sure

## Drag pan drops movement reported only on pointer release
- where: packages/core/src/interactions/actions/defaults/viewportDragPan.ts:142 (viewportDragPanAction onEnd)
- scenario: A hand drag moves 40 CSS pixels at unit scale, then the pointerup arrives at 48 pixels without an intervening pointermove. The dispatcher supplies the release delta through onEnd, but the camera lands at −40 instead of −48. With inertia enabled, velocity also misses the release sample.
- evidence: read
- severity: medium
- fix: none outside where
- size: function
- cause: the commit callback ignores release geometry
- confidence: sure

## A zoom trigger with an empty options object reports success without zooming
- where: packages/core/src/interactions/actions/defaults/viewportZoom.ts:154 (createViewportZoomAction)
- scenario: A toolbar calls registry.trigger('viewport.zoom', {}) using a shared options object. The typed call permits the omitted kind, but it falls through the switch and returns success without moving the view. Calling with the options object omitted takes the default zoom-in step.
- evidence: read
- severity: low
- fix: none outside where
- size: line
- cause: the default checks for an absent object instead of an absent kind
- confidence: sure

## Axis-locked Fit Content can move the camera while its host is collapsed
- where: packages/core/src/interactions/actions/defaults/viewportZoom.ts:209 (createViewportZoomAction)
- scenario: A canvas hosting a horizontal line has width 400 and temporarily collapses to height 0. Trigger y-only Fit Content while it is collapsed. fitViewToBounds returns the existing view because the host has no area, but holdFitToAxis treats that as a successful fit and shifts y to the line's coordinate. The camera should retain its position until the host can be measured with positive area.
- evidence: read
- severity: low
- fix: none outside where
- size: line
- cause: the unchanged-view sentinel is passed to degenerate-axis centering
- confidence: sure

## Files read

packages/core/src/interactions/actions/defaults/toolActivate.ts
packages/core/src/interactions/actions/defaults/toolResetToDefault.ts
packages/core/src/interactions/actions/defaults/touchZoom.ts
packages/core/src/interactions/actions/defaults/undoRedo.ts
packages/core/src/interactions/actions/defaults/viewportDragPan.ts
packages/core/src/interactions/actions/defaults/viewportWheelPan.ts
packages/core/src/interactions/actions/defaults/viewportZoom.ts

<!-- done: 4 findings, files read: 7 -->
