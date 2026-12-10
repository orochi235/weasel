# Findings: apps.site.demos.part1_1

No defects I would defend to a fixer. Candidates checked and ruled out (by reading the library code):

- AudioDemo `burst` books `when: t0 + i * 20`: `engine.now()` is in ms (`packages/audio/src/createAudioEngine.ts:26`), so 20 ms apart is right.
- AudioDemo insert toggles call `bypass()` on every effect per change: `bypass` returns early when unchanged (`packages/audio/src/inserts.ts:110`).
- AudioDemo "/ 8" readout: `voiceLimit` is per bus (one pool per bus, `createAudioEngine.ts:126`).
- AnimatorDemo hold toggled off then back on mid-fade: a replaced tween runs `onCancel`, not `onDone` (`packages/animator/src/types.ts:69`), so the holds are not released under a live hold.
- AnchorSelectLabDemo flower's closing notch at angle 2π differs from the start in float64, but `PathBuilder.build` stores coords as Float32Array, so `foldClosingCurve`'s exact compare folds it and the "16 anchors" holds.
- CanvasViewDemo `zoomInto` / thunked `bounds` match `(outer: View, dims: Dims)` in `packages/core/src/canvas/canvasViewProps.ts`.
- AlignDemo Shift+letter `to: 'pointer'` and flip `pivot: 'pointer'`: the `pointer` dep comes from `usePointerContext()` (`packages/core/src/canvas/deps/surface.ts`), and SceneCanvas mounts `PointerProviderIfRoot` when none is in scope.
- AnimationDemo stagger and breathing tweens that outlive a card write through `updateCardEffect`, which skips a pruned entry.

## Files read
apps/site/demos/AddExtremesLabDemo.tsx
apps/site/demos/AlignDemo.tsx
apps/site/demos/AlignmentGuidesDemo.tsx
apps/site/demos/AnchorFieldsLabDemo.tsx
apps/site/demos/AnchorSelectLabDemo.tsx
apps/site/demos/AnimationDemo.module.css
apps/site/demos/AnimationDemo.tsx
apps/site/demos/AnimatorDemo.module.css
apps/site/demos/AnimatorDemo.tsx
apps/site/demos/AnnotationCaptureDemo.tsx
apps/site/demos/AudioDemo.tsx
apps/site/demos/AutoControlsDemo.tsx
apps/site/demos/BendAlongLabDemo.tsx
apps/site/demos/BidiDemo.module.css
apps/site/demos/BidiDemo.tsx
apps/site/demos/BooleanOpsDemo.tsx
apps/site/demos/BridgeLabDemo.tsx
apps/site/demos/CanvasViewDemo.module.css
apps/site/demos/CanvasViewDemo.tsx
apps/site/demos/ClipDemo.module.css
apps/site/demos/ClipDemo.tsx

<!-- done: 0 findings, files read: 21 -->
