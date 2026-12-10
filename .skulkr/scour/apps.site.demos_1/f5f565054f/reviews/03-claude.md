# Findings: apps.site.demos.part1_1

No defects I would defend to a fixer. Candidates traced and cleared:

- AnimatorDemo `hold` toggled on→off→on mid-ramp: tween `onDone` does not run on cancel (`packages/animator/src/types.ts:69`), so the replaced off-ramp never releases the holds.
- AudioDemo `burst` `when: t0 + i * 20`: `engine.now()` and `when` are both in ms (`packages/audio/src/types.ts:21`).
- BidiDemo `line.levels[i]` indexed by logical index: `reorderLine` stores `levels[i - start]`, with start 0 here.
- AnchorSelectLabDemo flower's last notch at angle 2π vs start (y off by ~3e-14): coords are stored as Float32, so `foldClosingCurve`'s exact compare folds it, giving 16 anchors as documented.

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
