## The configured wheel-pan axis is ignored by imperative calls
- where: packages/core/src/interactions/actions/defaults/viewportWheelPan.ts:33 (createViewportWheelPanAction)
- scenario: Register createViewportWheelPanAction({ axis: 'x' }) and trigger 'viewport.wheelPan' with { deltaY: 40 }. The action moves y because only the default gesture bindings carry the configured axis. The configured action should keep y fixed when the caller omits an axis.
- evidence: read
- severity: low
- fix:
- size: function
- cause: factory defaults live only in the gesture bindings
- confidence: sure

## A pinch starting with coincident pointers jumps in scale
- where: packages/core/src/interactions/actions/defaults/touchZoom.ts:56 (createTouchZoomAction)
- scenario: Two touch pointers reported at the same coordinates start with spread 0, which multiTouchGeometry produces for coincident pointers. If the first move separates them by 12 px, the action applies 12× zoom before clamping. The first positive spread should establish a baseline because there is no starting distance to divide by.
- evidence: read
- severity: low
- fix:
- size: function
- cause: synthetic one-pixel starting spread
- confidence: sure

## Omitting the optional zoom kind can turn zoom-in into a no-op
- where: packages/core/src/interactions/actions/defaults/viewportZoom.ts:154 (createViewportZoomAction)
- scenario: registry.trigger('viewport.zoom') zooms in, but registry.trigger('viewport.zoom', {}) passes the declared type and reaches the switch with kind undefined, so the camera stays put. Both calls omit the zoom kind and should use the same default.
- evidence: read
- severity: low
- fix:
- size: line
- cause: default checks the params object instead of its kind
- confidence: sure

## Axis-locked zoom can change the locked scale and translation
- where: packages/core/src/interactions/actions/defaults/viewportZoom.ts:178 (createViewportZoomAction)
- scenario: At scale { x: 1, y: 2 }, configure axis 'x' and max 1.5, then wheel-zoom at a nonzero y coordinate. zoomAt clamps y to 1.5 and moves the y origin to hold the anchor. Pinch and keyboard steps do the same. The action promises to preserve y scale and translation, as its Fit Content path does.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unit factor still clamps the locked axis
- confidence: sure

## Axis-locked Fit Content uses the pre-transform extent of framed bounds
- where: packages/core/src/interactions/actions/defaults/viewportZoom.ts:227 (holdFitToAxis)
- scenario: A custom ViewApi reports a vertical line as width 0 and height 100 with a quarter-turn rotation. With axis 'x', fitViewToBounds computes the scale and placement using its drawn horizontal extent, but holdFitToAxis sees the original zero width and replaces that result with the current scale and a center based on content.x. Fit should use the line's drawn extent and center.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fit and axis handling use different bounds
- confidence: sure

## Axis-locked Fit Content can move a camera while its host has zero area
- where: packages/core/src/interactions/actions/defaults/viewportZoom.ts:209 (createViewportZoomAction)
- scenario: Fit a vertical line with axis 'x' while the canvas host measures 0×0. fitViewToBounds returns the current view to signal that fitting is impossible. holdFitToAxis still takes the zero-width line branch and sets x to content.x, so showing the host again reveals a shifted camera. The current view should be preserved until the host can be fitted.
- evidence: read
- severity: low
- fix:
- size: line
- cause: axis postprocessing overrides the unchanged-view result
- confidence: sure

## Files read

packages/core/src/interactions/actions/defaults/toolActivate.ts
packages/core/src/interactions/actions/defaults/toolResetToDefault.ts
packages/core/src/interactions/actions/defaults/touchZoom.ts
packages/core/src/interactions/actions/defaults/undoRedo.ts
packages/core/src/interactions/actions/defaults/viewportDragPan.ts
packages/core/src/interactions/actions/defaults/viewportWheelPan.ts
packages/core/src/interactions/actions/defaults/viewportZoom.ts

<!-- done: 6 findings, files read: 7 -->
