## Two embedded minimaps use the same zoom limits
- where: packages/minimap/src/createMinimapContribution.ts:187 (createMinimapContribution)
- scenario: Mount two contributions with distinct IDs and maximum zooms of 2 and 8. The contribution registered last supplies the zoom actions for both. Scrolling or pinching in the first minimap can take the main view past its configured limit of 2 even though the binding is scoped to the first minimap.
- evidence: read
- severity: medium
- fix: packages/minimap/src/actions.ts
- size: design
- cause: per-instance zoom options captured by globally shared action IDs
- confidence: sure

## Embedded custom fit callbacks can stay stale across redraws
- where: packages/minimap/src/createMinimapContribution.ts:156 (fitCamera)
- scenario: Build the contribution once with a custom fit function that reads the current selection from a ref and frames it. Change the selection and request a redraw without editing the scene or resizing the minimap. The previous camera is returned and the callback never reads the new selection.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cache key omits external inputs of custom fit callbacks
- confidence: sure

## Embedded minimap fit includes layers that its layer filter removes
- where: packages/minimap/src/createMinimapContribution.ts:160 (fitCamera)
- scenario: Filter a distant reference scene layer out of the minimap through its layers option. The remaining nearby drawing can still be squeezed into a few pixels because the default fit includes the distant reference layer. The detached minimap accounts for its layer visibility when fitting.
- evidence: read
- severity: medium
- fix: packages/minimap/src/minimapMath.ts
- size: design
- cause: paint layer selection is absent from fit computation
- confidence: sure

## Detached minimap callback documentation promises an unchanged scale
- where: packages/minimap/src/MinimapCanvas.tsx:34 (MinimapCanvasProps)
- scenario: Implement the documented onMainViewChange contract by applying only x and y and retaining the existing scale. The default wheel and pinch handlers hand the callback a changed scale, so this implementation can drift around the zoom anchor without visibly zooming.
- evidence: read
- severity: low
- fix:
- size: line
- cause: callback documentation predates default zoom
- confidence: sure

## The original drag can erase a pinch's camera position on release
- where: packages/minimap/src/actions.ts:92 (createMinimapPanAction)
- scenario: Start dragging with one finger, leave that finger stationary, then add a second finger and move only the second finger to zoom or pan. The recognizer updates the pinch and dispatches pointer moves only for the second finger. Lift either finger to end the pinch, then release the original drag finger at its stationary point. The pan never observed a sample while pinching, so its commit recenters with its old offset and snaps the camera away from the position the pinch left.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pan rebase depends on a move from the original finger during the pinch
- confidence: sure

## Main-canvas inertia keeps moving the view after minimap input
- where: packages/minimap/src/actions.ts:41 (centerRootOn)
- scenario: Fling the main canvas with an inertia-enabled viewport drag and immediately press in its embedded minimap. The press writes the requested center, then the running decay loop writes another view and displaces it. The same decay can overwrite wheel and touch zoom changes from the minimap. The ordinary viewport actions stop decay when they take over the camera.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: minimap actions write the camera without canceling its decay
- confidence: sure

## Files read

packages/minimap/src/MinimapCanvas.tsx
packages/minimap/src/actionParamSchema.ts
packages/minimap/src/actions.ts
packages/minimap/src/createMinimapContribution.ts

<!-- done: 6 findings, files read: 4 -->
