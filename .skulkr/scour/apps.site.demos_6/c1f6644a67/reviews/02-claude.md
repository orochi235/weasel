## ParallaxDemo zooms about the stage's bottom center from its ZoomControl, but wheel/pinch zoom through `presets.view` still zooms about the pointer
- where: apps/site/demos/ParallaxDemo.tsx:149 (zoomTo) and :186 (SceneCanvas features/viewport)
- scenario: the demo's own comment says a zoom about any point above the stage bottom sinks the ground off the stage and, with `viewport={{ pan: { axis: 'x' } }}`, panning can't bring it back. `zoomTo` avoids that for the ZoomControl only. A wheel zoom or pinch on the canvas goes through `presets.view`'s zoom action, which zooms about the cursor, so scrolling the wheel with the pointer mid-stage gives exactly the vertical offset the comment warns about. Only "reset view" recovers it. The zoom anchor is decided one way for the control and another for the wheel.
- evidence: read (viewport zoom anchor inferred from presets.view; the option for a fixed wheel anchor was not located)
- severity: low
- fix: apps/site/demos/ParallaxDemo.tsx (and possibly the viewport zoom action's options, if no anchor option exists)
- size: function
- cause: zoom anchor answered in two places
- confidence: likely

## PTouchLabelDemo's status line keeps a preview-render error after a later render succeeds
- where: apps/site/demos/PTouchLabelDemo.tsx:67 (render-preview effect)
- scenario: an edit makes `renderLabel` reject, so the status shows the error. The next edit renders fine and the preview updates, but nothing clears the status, so the stale error stays beside a correct preview until a button press overwrites it.
- evidence: read
- severity: low
- size: line
- cause: success path never resets status
- confidence: sure

## Files read
apps/site/demos/MenuDemo.tsx
apps/site/demos/MermaidKindsDemo.tsx
apps/site/demos/MinimapDemo.module.css
apps/site/demos/MinimapDemo.tsx
apps/site/demos/ModesDemo.module.css
apps/site/demos/ModesDemo.tsx
apps/site/demos/MoveSnapDemo.tsx
apps/site/demos/MultiSelectDemo.tsx
apps/site/demos/PTouchLabelDemo.module.css
apps/site/demos/PTouchLabelDemo.tsx
apps/site/demos/PageGridDemo.module.css
apps/site/demos/PageGridDemo.tsx
apps/site/demos/PaintDemo.module.css
apps/site/demos/PaintDemo.tsx
apps/site/demos/PaintKindsDemo.module.css
apps/site/demos/PaintKindsDemo.tsx
apps/site/demos/PanZoomDemo.tsx
apps/site/demos/ParallaxDemo.tsx
apps/site/demos/PathAnchorEditDemo.tsx
apps/site/demos/PathConstraintsLabDemo.module.css
apps/site/demos/PathConstraintsLabDemo.tsx
apps/site/demos/PathDirectionLabDemo.tsx
apps/site/demos/PathMotionDemo.tsx
apps/site/demos/PathPoseDemo.tsx

<!-- done: 2 findings, files read: 24 -->
