## Axis-locked viewport zoom changes the locked axis when its scale is outside the clamp

- where: packages/core/src/interactions/actions/defaults/viewportZoom.ts:178 (createViewportZoomAction)
- scenario: Open a canvas with scale {x: 1, y: 2} and zoom configured with axis 'x' and max 1.5. Wheel or trackpad zoom clamps y to 1.5 and shifts the y origin around the pointer. The key step at line 193 also clamps y. The option promises to preserve both y values, as the axis-locked fit does.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: factor one still clamps the locked axis
- confidence: sure

## Axis-locked touch zoom rescales the locked axis during a pinch

- where: packages/core/src/interactions/actions/defaults/touchZoom.ts:80 (createTouchZoomAction)
- scenario: Set touchZoom to axis 'x' with max 1.5 and start at scale {x: 1, y: 2}. Spread two fingers horizontally with a stationary centroid. The action changes y scale to 1.5 and shifts y around the centroid. Only x should zoom. Centroid motion should still pan both axes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: factor one still clamps the locked axis
- confidence: sure

## Empty Fit Content resets the locked axis

- where: packages/core/src/interactions/actions/defaults/viewportZoom.ts:211 (createViewportZoomAction)
- scenario: On an x-only zoom canvas, pan vertically, delete the last object, then press Cmd+Alt+0. With no content bounds the action applies the full home view, losing the y pan and any y scaling. Fit Content promises to preserve the locked axis. Cmd+0 is the binding documented to reset both.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: empty fit shares the unconditional reset path
- confidence: sure

## Configured wheel pan loses its axis lock on imperative invocation

- where: packages/core/src/interactions/actions/defaults/viewportWheelPan.ts:62 (createViewportWheelPanAction)
- scenario: Register the descriptor with axis 'x' and use registry.trigger('viewport.wheelPan', { deltaY: 100 }) from a custom pan control. The vertical delta moves the view, although the factory's axis setting locks pan to x. Dispatching the same delta through the default bare wheel binding leaves y alone.
- evidence: read
- severity: low
- fix:
- size: function
- cause: configured axis lives only in default bindings
- confidence: sure

## Axis-locked Fit Content uses the unrotated extent of a framed line

- where: packages/core/src/interactions/actions/defaults/viewportZoom.ts:233 (holdFitToAxis)
- scenario: A custom ViewApi returns the framed bounds of a vertical line rotated 90 degrees for Fit Content. With axis 'x', fitViewToBounds computes the fit from the drawn horizontal extent, but holdFitToAxis reads the original width of zero, discards the fitted scale and centers the raw origin. The rotated line should be fitted and centered on x using its drawn bounds.
- evidence: read
- severity: low
- fix: packages/core/src/core/viewport/fitViewToBounds.ts
- size: function
- cause: the fit and the axis projection inspect different bounds
- confidence: sure

## Tool activation reports success when invoked without a tool

- where: packages/core/src/interactions/actions/defaults/toolActivate.ts:64 (createToolActivateAction)
- scenario: Call the typed registry.trigger('tool.activate') with an active-tool dependency. The registry allows omitted params, enabled accepts the call, and run returns ordinary completion without changing the active tool. An invocation with no target should decline so the caller receives false.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing target returns successful completion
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
