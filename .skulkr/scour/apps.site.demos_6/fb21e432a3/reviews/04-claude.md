No defects found that I would defend to the fixer. I checked these against the library code:
- MoveSnapDemo: `slotPose` is a world pose (move.behaviors.integration.test.ts puts slots at world x 210), so the bin slots are not offset twice.
- PageGridDemo: `before: 'grid'` names a standard layer slot (layerOrder.test.ts), so the paper still anchors when the grid layer is off.
- ModesDemo: `scene.getSelection()` exists (sceneSelection.ts). Mode shortcuts call the demo's own `enter`, so focus mode always sets its target and invalidates the dim.
- PathConstraintsLab and ModesDemo call `useSyncExternalStore` without a server snapshot. That is harmless because the site has no SSR or hydration (no renderToString or hydrateRoot under apps/site).
- PathDirectionLab: there are six RING_COLORS entries for six anchors (start, then five curve ends, the last back on the start).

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
apps/site/demos/PathSnapLabDemo.tsx
apps/site/demos/PdfDemo.module.css

<!-- done: 0 findings, files read: 26 -->
