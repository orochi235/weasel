## DiagramDropDemo mints a node id inside a state updater, so StrictMode skips ids
- where: apps/site/demos/DiagramDropDemo.tsx:77 (onDropItem)
- scenario: in development (React StrictMode double-invokes `setSt` updaters) a drop of `step` runs `++made` twice; the first drop is named `step-2`, the next `step-4`. The updater should be pure: mint the id before calling `setSt`.
- evidence: read
- severity: low
- size: line
- cause: side effect in a state updater
- confidence: likely

## DiagramDropDemo states its "shelf locked" and "notes stay out of the row" rules twice, and tells a note apart two ways
- where: apps/site/demos/DiagramDropDemo.tsx:68 (canDropItem)
- scenario: `canReparent` (line 59) and `canDropItem` (line 68) each hold the same two refusals. One finds a note by its palette kind (`item === 'note'`), the other by its id prefix (`isNote`). If one rule is edited (another locked container, a renamed kind), a palette drop and a drag of an existing node give different answers for the same move. One predicate over (is a note, target container) should serve both.
- evidence: read
- severity: low
- fix: apps/site/demos/DiagramDropDemo.tsx
- size: function
- cause: one decision defined in two places
- confidence: sure

## Files read
apps/site/demos/ClockDemo.module.css
apps/site/demos/ClockDemo.tsx
apps/site/demos/ClothWarpLabDemo.tsx
apps/site/demos/ColorMatrixDemo.module.css
apps/site/demos/ColorMatrixDemo.tsx
apps/site/demos/CompoundPathsDemo.module.css
apps/site/demos/CompoundPathsDemo.tsx
apps/site/demos/ContextMenuDemo.tsx
apps/site/demos/CursorDemo.module.css
apps/site/demos/CursorDemo.tsx
apps/site/demos/CurvatureCombLabDemo.tsx
apps/site/demos/CurveLabDemo.tsx
apps/site/demos/CustomShaderDemo.module.css
apps/site/demos/CustomShaderDemo.tsx
apps/site/demos/D3SortableDemo.tsx
apps/site/demos/DebugOverlayDemo.tsx
apps/site/demos/DemoStage.tsx
apps/site/demos/DevtoolsDemo.module.css
apps/site/demos/DevtoolsDemo.tsx
apps/site/demos/DiagramClustersDemo.tsx
apps/site/demos/DiagramDataDemo.tsx
apps/site/demos/DiagramDrawOnDemo.tsx
apps/site/demos/DiagramDropDemo.module.css
apps/site/demos/DiagramDropDemo.tsx
apps/site/demos/DiagramEdgesDemo.tsx
apps/site/demos/DiagramElkDemo.tsx
apps/site/demos/DiagramLayoutDemo.tsx
apps/site/demos/DiagramLiveDemo.tsx

<!-- done: 2 findings, files read: 28 -->
