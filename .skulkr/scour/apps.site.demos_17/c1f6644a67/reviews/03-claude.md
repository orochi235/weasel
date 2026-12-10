# Findings: apps.site.demos.part6_1

No defects I would defend to a fixer. Checked and cleared:

- TrialClockDemo: `useTrialClock` re-renders through `useNotified(clock)`, so the Play/Pause label follows `rate`; resuming uses the kept direction.
- TweenLabDemo: the seeded tween leaves out `reverse`, and an absent `reverse` means `'auto'` (`packages/path-tools/src/pathEffects/params.ts:80`), which matches the panel's default.
- TiledSurfaceDemo: under `paintInto`, `api.surface` is the caller's canvas from the first handle (`packages/core/src/canvas/useCanvasHandle.ts:77`), so `PaneLoupe`'s one-shot effect does not miss it.
- VertexColorAnimationDemo: runs are `interrupt: false` (`packages/animator/src/colorHelpers.ts:66`), so starting from the last heading matches the comment.
- TimelineFramesDemo: a second run is guarded, cancel is honored after each wait, unmount aborts, and the download gap is a constant `setTimeout`.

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

<!-- done: 0 findings, files read: 15 -->
