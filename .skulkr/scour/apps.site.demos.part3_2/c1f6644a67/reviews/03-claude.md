# Findings: apps.site.demos.part3_2

No defects I would defend to a fixer. I checked these candidates against the code they call and ruled each out:

- PageGridDemo `paper: { before: 'grid' }` with the grid off: `grid` is a standard slot and `composeOrderedLayers` runs `emitBefore(slot)` whether or not the slot has a layer (packages/core/src/canvas/layerOrder.ts:95), so paper still draws under the scene.
- MenuDemo "Show grid" capturing a stale `grid`: running an item without `keepOpen` calls `finish()` (packages/menu/src/controller.ts:113), so the next open rebuilds the entries.
- ModesDemo focus target going stale when the mode changes: ToolPalette only reads `modeRegistry` and never calls `setMode`, so `enter` is the only way into focus.
- ModesDemo leaking a decorations subscription: `createModeDecorations` subscribes to the registry only when it gets a subscriber (packages/modes/src/decorations.ts:77).
- PTouchLabelDemo's painter registration: `register` returns its own release (packages/core/src/canvas/nodeShapeRegistry.ts:135), and the effect returns it.
- PathConstraintsLabDemo's conflict labels: `constraintConflictsOf` returns indices into the same `constraintsOf(node.data)` list the status line uses.
- PathMotionDemo starting a ride off the track: `pathMotion` jumps the pose to the path's start on the first frame, as its docs say (packages/core/src/animation/pathMotion.ts:43).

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

<!-- done: 0 findings, files read: 24 -->
