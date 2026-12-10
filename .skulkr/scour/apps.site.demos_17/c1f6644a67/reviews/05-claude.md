## ToolReflectionDemo's conflicts panel feeds the whole tool registry to `findConflicts`, which its own doc says over-reports
- where: apps/site/demos/ToolReflectionDemo.tsx:33 (ToolReflectionDemoInner)
- scenario: `toolList = Object.values(tools.registry)` (every active-slot tool) goes to `findConflicts`. Its docstring (packages/routing/src/tools/routing/reflection/conflicts.ts:64-66) reads: "Feeding this a whole tool *registry* over-reports, because registry tools take turns in the active slot and can't collide with each other — see `findScopedConflicts`." So any two registry tools that bind the same gesture (for example hand and select both on a drag) show up as conflicts that cannot happen. Real ambient and action-hotkey collisions, which `findScopedConflicts` checks, never show. The "Conflicts (N)" panel answers the question differently from the kit's scoped reflection, and the demo teaches the wrong call.
- evidence: read
- severity: medium
- fix: apps/site/demos/ToolReflectionDemo.tsx
- size: line
- cause: unscoped conflict finder used over a registry
- confidence: sure

## Files read
apps/site/demos/TiledSurfaceDemo.tsx
apps/site/demos/TimelineDemo.tsx
apps/site/demos/TimelineFramesDemo.tsx
apps/site/demos/ToolReflectionDemo.module.css
apps/site/demos/ToolReflectionDemo.tsx
apps/site/demos/TransformDemo.tsx
apps/site/demos/TrialClockDemo.module.css
apps/site/demos/TrialClockDemo.tsx
apps/site/demos/TugLabDemo.tsx
apps/site/demos/TweenLabDemo.tsx
apps/site/demos/UiInputDemo.module.css
apps/site/demos/UiInputDemo.tsx
apps/site/demos/UiLogicDemo.module.css
apps/site/demos/UiLogicDemo.tsx
apps/site/demos/VertexColorAnimationDemo.tsx

<!-- done: 1 findings, files read: 15 -->
