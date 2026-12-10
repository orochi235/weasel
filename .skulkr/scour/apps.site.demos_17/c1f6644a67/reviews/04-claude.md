## Tween lab's scene is built from the config defaults, so after Reset the tween node disagrees with the panel
- where: apps/site/demos/TweenLabDemo.tsx:62 (createLabScene)
- scenario: set "Steps" to 12 (the panel fires `editPathEffect`, the tween shows 12 steps), then press Reset. `useTrialScene` sets `state.scene` to null and loads a fresh `createLabScene()`, which builds the tween from `config.defaults()` (5 steps). The panel still reads 12, and `usePathEffectSettings` only re-triggers `editPathEffect` on a config *change*, so nothing resyncs: the canvas shows 5 steps under a panel saying 12. The same happens for a trial whose stored config is not the default but whose scene state is null. The tween should be built from the trial's current config (`settingsOf(ctx.config)`), or resynced on reset (`useTrialSceneReset`).
- evidence: read (packages/labkit/src/scene/useTrialScene.ts:14-39, apps/site/demos/pathEffectLab.tsx:25-42)
- severity: medium
- fix: apps/site/demos/TweenLabDemo.tsx, apps/site/demos/pathEffectLab.tsx
- size: function
- cause: scene factory reads defaults, not live config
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
