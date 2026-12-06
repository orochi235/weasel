## ParallaxDemo's wheel/pinch zoom clamps to 0.1–8 while its ZoomControl clamps to 0.5–3
- where: apps/site/demos/ParallaxDemo.tsx:191 (ParallaxDemoInner, `viewport` prop) and :170 (ZoomControl)
- scenario: wheel or pinch on the stage zooms out past 0.5 (down to the viewport-zoom default 0.1) or in past 3 (up to 8); `zoomTo` and the ZoomControl clamp at ZOOM_MIN/ZOOM_MAX, so the control shows a zoom outside its own min/max, and its next step snaps the view back into range. The zoom range is answered two ways: the demo's constants for the control, `DEFAULT_MIN_ZOOM`/`DEFAULT_MAX_ZOOM` (packages/core/src/interactions/actions/defaults/viewportZoom.ts:118) for the wheel. It should be one range.
- evidence: read
- severity: medium
- fix: apps/site/demos/ParallaxDemo.tsx
- size: line
- cause: zoom bounds not passed to the viewport zoom action
- confidence: likely

## ParallaxDemo's wheel/pinch zoom anchors at the pointer, which sinks the ground the demo says must stay on stage
- where: apps/site/demos/ParallaxDemo.tsx:160 (zoomTo comment) and :191 (`viewport={{ pan: { axis: 'x' } }}`)
- scenario: the demo anchors ZoomControl zooms at the stage's bottom center because, with pan held to x, "a zoom about any higher point sinks the ground off the stage with no way to bring it back". The wheel/pinch zoom from `presets.view` zooms about the pointer (`zoomAt(current, focal(), …)`, viewportZoom.ts:178), so a wheel-in over the sky pushes the ground below the stage, and a vertical pan can't bring it back; only "reset view" recovers. Wheel zoom should keep the same bottom anchor (or y should be pinned).
- evidence: read
- severity: medium
- fix: apps/site/demos/ParallaxDemo.tsx, packages/core/src/interactions/actions/defaults/viewportZoom.ts (if no anchor option exists)
- size: function
- cause: control and gesture zoom use different anchors
- confidence: likely

## PTouchLabelDemo leaves a preview-render error on the status line after later renders succeed
- where: apps/site/demos/PTouchLabelDemo.tsx:66 (preview effect)
- scenario: one edit makes `renderLabel` reject (e.g. a transient font/paint failure); `setStatus(String(err))` runs. The next edit renders fine, but the success path never clears `status`, so the error stays shown under a correct preview until a Download/Print overwrites it.
- evidence: read
- severity: low
- size: line
- cause: success path does not reset status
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

<!-- done: 3 findings, files read: 24 -->
