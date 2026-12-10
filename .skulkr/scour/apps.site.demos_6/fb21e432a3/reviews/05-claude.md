# Findings: apps.site.demos.part3_2

No defects found that I would defend to a fixer. I traced these candidates and ruled each out:

- PageGridDemo's paper layer is anchored `before: 'grid'` even when the grid layer is hidden. That is safe: `grid` is a standard slot, so the anchor still resolves (packages/core/src/canvas/layerOrder.ts:84-99).
- ModesDemo's mode decorations and scoping dim are never disposed. That is safe: both subscribe to the registry lazily, through listeners (packages/modes/src/decorations.ts, scopingLayer.ts).
- ModesDemo's ToolPalette might set the mode and skip the focus target setup. It doesn't: the palette only reads the registry (packages/ui/src/components/ToolPalette/ToolPalette.tsx:117-128).
- ParallaxDemo's `zoomTo` anchor might be in the wrong space. It isn't: `zoomAt` takes a screen-space anchor (packages/core/src/core/viewport/zoomAt.ts:67).
- ParallaxDemo's intro might keep ticking after unmount. It doesn't: `useAnimator` cancels running animations on unmount.
- PathConstraintsLabDemo's status line might map conflicts to the wrong constraints. It doesn't: `constraintConflictsOf` returns indices into `constraintsOf(node.data)`.
- PdfDemo.module.css's `.stage::after` fold needs a positioned parent. It has one: `.ckd-stage` is `position: relative`, and the canvas has no pan or zoom feature, so screen x 280 stays on world x 280.
- PaintKindsDemo's list might not update after the mesh gradient loads. It does: `usePaintKinds` subscribes to the registry.
- ModesDemo's `scene.getSelection()` might not see the canvas's selection. It does: the preset's selection is built over the scene (useCanvasSelection.ts:42).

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
