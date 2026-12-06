## ParallaxDemo's 0.5–3 zoom clamp holds only for the ZoomControl; Cmd+wheel and pinch zoom to the kit's 0.1–8
- where: apps/site/demos/ParallaxDemo.tsx:190 (ParallaxDemoInner, `viewport={{ pan: { axis: 'x' } }}`)
- scenario: Cmd+wheel or pinch on the stage → `viewport.zoom` / `touchZoom` run with their default 0.1–8 clamp (viewportProp.ts:22–39), so the view reaches e.g. ×8 or ×0.1 while the ZoomControl beside it says its range is `ZOOM_MIN`–`ZOOM_MAX` (0.5–3) and `zoomTo` clamps to that. One limit is answered two ways. It should pass `zoom: { min: ZOOM_MIN, max: ZOOM_MAX }` (and the same `touchZoom`) so every zoom path shares the clamp.
- evidence: read
- severity: medium
- fix: apps/site/demos/ParallaxDemo.tsx
- size: line
- cause: clamp given to the control, not the viewport
- confidence: sure

## ParallaxDemo zooms about the bottom-center only from the ZoomControl; wheel and pinch zoom about the pointer and sink the ground
- where: apps/site/demos/ParallaxDemo.tsx:153 (zoomTo) and :190 (viewport prop)
- scenario: the comment at :151 says a zoom about any point above the stage's bottom edge sinks the ground off the stage, with no vertical pan to recover it, so `zoomTo` anchors at `{ x: W/2, y: H }`. Cmd+wheel with the pointer mid-stage, or a pinch, zooms about the pointer, which moves the ground off screen. `viewport.pan: { axis: 'x' }` locks only wheel pan (viewportProp.ts:31–33), so the zoom paths don't keep the same anchor, and drag-pan isn't locked by it either. The only way back is "reset view".
- evidence: read
- severity: medium
- fix: apps/site/demos/ParallaxDemo.tsx
- size: function
- cause: anchor rule applied on one zoom path only
- confidence: likely

## PTouchLabelDemo keeps a preview-render error on the status line after later renders succeed
- where: apps/site/demos/PTouchLabelDemo.tsx:68 (render-preview effect)
- scenario: one `renderLabel` rejects (e.g. a transient font or raster failure mid-edit) → `setStatus(String(err))`; the next edit renders fine, but nothing clears `status`, so the error stays shown next to a correct preview until Download or Print writes over it.
- evidence: read
- severity: low
- fix: apps/site/demos/PTouchLabelDemo.tsx
- size: line
- cause: success path never clears the error status
- confidence: sure

## PaintKindsDemo's "Load mesh gradient" fails silently
- where: apps/site/demos/PaintKindsDemo.tsx:47 (Button onClick → getPaintKind)
- scenario: the mesh-gradient chunk fails to load (offline, a 404 after a deploy) → `getPaintKind` swallows the warm rejection (`.catch(() => {})`, paintKinds.ts:201), so the button stays enabled and nothing tells the user why the kind never shows up in the list.
- evidence: read
- severity: low
- fix: apps/site/demos/PaintKindsDemo.tsx
- size: function
- cause: fire-and-forget load with swallowed error
- confidence: likely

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

<!-- done: 4 findings, files read: 24 -->
