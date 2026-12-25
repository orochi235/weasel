## A detached marker can mount with a stale outline and hit box
- where: packages/minimap/src/MinimapCanvas.tsx:167 (MinimapCanvasInner)
- scenario: Mount with an AimSource whose camera is initialized or resized by the source canvas in a layout effect → the minimap reads the old aim during render and subscribes after the layout effect has already published the only update. The stale outline can remain until another render, while a press resolves against the current aim. The outline should reflect the current aim when the subscription starts.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: render-time read followed by passive subscription without a snapshot check
- confidence: sure

## A drag snaps the main camera back after a pinch moved by the second finger
- where: packages/minimap/src/actions.ts:92 (createMinimapPanAction)
- scenario: Start a one-finger pan, hold that finger still, add a second finger and move only the second finger to zoom, then lift it. The first finger's pan survives, but it received no move while the pinch was active, so rebase stays false. Its next move or release centers the camera on the first finger again, jumping away from the camera center established by the pinch instead of continuing from it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pan detects an intervening pinch only on its own move samples
- confidence: sure

## Embedded minimaps with different zoom limits share one clamp
- where: packages/minimap/src/createMinimapContribution.ts:185 (createMinimapContribution)
- scenario: Install two minimap contributions with different ids and different zoom clamps on one SceneCanvas. Each binding is scoped to its own view, but both contributions register the same wheel and touch zoom action ids into the same action registry. Action lookup uses the shared id, so zooming one minimap can use the other's limits instead of its own.
- evidence: read
- severity: medium
- fix: packages/minimap/src/actions.ts, packages/minimap/src/actionParamSchema.ts
- size: design
- cause: view-scoped bindings refer to surface-wide action ids holding instance-specific options
- confidence: sure

## Embedded minimap fit can frame scene layers that it does not paint
- where: packages/minimap/src/createMinimapContribution.ts:159 (fitCamera)
- scenario: Use the layers option to omit a scene layer containing a distant object from a minimap with the default scene fit. The view paints only the selected layers, but computeFitView receives the full scene without any layer selection, so the distant object makes the visible content shrink into a corner instead of fitting the painted subset.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fit and paint use different layer selections
- confidence: sure

## Files read

packages/minimap/src/MinimapCanvas.tsx
packages/minimap/src/actionParamSchema.ts
packages/minimap/src/actions.ts
packages/minimap/src/createMinimapContribution.ts

<!-- done: 4 findings, files read: 4 -->
