## TweenLabDemo seeds its tween from the schema defaults, not the trial's config
- where: apps/site/demos/TweenLabDemo.tsx:64 (createLabScene)
- scenario: a trial whose config differs from the defaults (e.g. a new trial opened with Steps = 12, or config carried over from another trial) builds its scene fresh through `createLabScene`, which reads `config.defaults()` (steps 5, distance 40, …) and also leaves out `direction`/`reverse`. The panel shows 12 steps while the seeded tween draws 5; `usePathEffectSettings` only pushes settings on a later config *change* (`useTrialConfigChange`), so the two disagree until the user touches a control. Should seed from the trial's own config (`settingsOf(ctx.config)`).
- evidence: read
- severity: low
- fix: apps/site/demos/TweenLabDemo.tsx
- size: function
- cause: scene factory reads schema defaults instead of the live config
- confidence: likely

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
