## ParallaxDemo's canvas zoom ignores the demo's 0.5–3 range and zooms about the pointer, sinking the ground off the stage
- where: apps/site/demos/ParallaxDemo.tsx:183 (ParallaxDemoInner, `viewport={{ pan: { axis: 'x' } }}`)
- scenario: Cmd+wheel or a two-finger pinch over the canvas. `presets.view` zooms with the kit's 0.1–8 clamp (viewportProp.ts:22,35), not ZOOM_MIN/ZOOM_MAX, so the view reaches 0.1 or 8 while the ZoomControl beside it claims a 0.5–3 range and shows a value outside it. The zoom is also anchored at the pointer, not at the stage's bottom center. The `zoomTo` comment (line 145) says that "sinks the ground off the stage with no way to bring it back". Only the ZoomControl path honors the anchor and the clamp, so the same decision gets two answers. It should pass `zoom: { min: ZOOM_MIN, max: ZOOM_MAX }` and `touchZoom` the same, and either anchor them to the bottom center or turn them off.
- evidence: read (viewportProp.ts zoom/touchZoom defaults; zoomAt clamp used only in zoomTo)
- severity: medium
- fix: apps/site/demos/ParallaxDemo.tsx
- size: line
- cause: zoom limits and anchor given only to the ZoomControl path
- confidence: likely

## ParallaxDemo still pans vertically by middle-drag and the hand tool, though the demo treats panning as horizontal-only
- where: apps/site/demos/ParallaxDemo.tsx:183 (ParallaxDemoInner, `viewport={{ pan: { axis: 'x' } }}`)
- scenario: `viewport.pan` only locks wheel pan (viewportProp.ts:31–33). `presets.view` also adds middle-drag pan (`createMiddleDragPanContribution`) and `viewportDragPanAction`/the hand tool, and these default to `axis: 'both'` (viewportDragPan.ts:97). A middle-drag downward moves the view vertically, and the ground and sky planes leave the stage, which the demo's horizontal lock and the `zoomTo` comment assume cannot happen. Reset view is the only way back.
- evidence: read (presets/view.ts, viewportDragPan.ts axis default, useHandTool axis param)
- severity: low
- fix: apps/site/demos/ParallaxDemo.tsx
- size: line
- cause: axis lock given only to wheel pan
- confidence: likely

## PTouchLabelDemo leaves a preview render error on the status line after later renders succeed
- where: apps/site/demos/PTouchLabelDemo.tsx:68 (PTouchLabelDemo, preview effect)
- scenario: one edit makes `renderLabel` reject, and the status shows the error. The next edit renders fine, but the success path never clears `status`, so the stale error stays beside a correct preview until a Download or Print overwrites it.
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
