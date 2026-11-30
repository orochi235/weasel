## ClipDemo forces `loop: true` over the loaded clip and saves without `loop` or `ranges`
- where: apps/site/demos/ClipDemo.tsx:55 (ClipDemo effect), apps/site/demos/ClipDemo.tsx:75 (save)
- scenario: edit the JSON to `"loop": 2` (or add `ranges`) and press "load the JSON" → the effect spreads `{ ...live, loop: true }`, so the clip's own `loop` is silently replaced and it loops forever. "save to JSON" then writes `toClip({ tracks })` only, so `loop` and `ranges` vanish from the saved text, although `toClip`'s doc (packages/animator/src/timeline/clip.ts:333) says to pass `loop: handle.loop()` off a running timeline. The round trip the demo's hint promises ("toClip reads the live timeline back into data") drops options.
- evidence: read
- severity: low
- fix: apps/site/demos/ClipDemo.tsx
- size: line
- cause: hard-coded loop overrides clip; save omits handle.loop()
- confidence: sure

## Bend lab's opening/reset scene ignores the trial's config
- where: apps/site/demos/BendAlongLabDemo.tsx:50 (createLabScene)
- scenario: the `bent` node is built from `settingsOf(config.defaults())`. A trial opened or Reset with a non-default `configSeed` (labkit's `resetTrial` seeds config from `current.configSeed`, packages/labkit/src/trial/trialOps.ts:159) shows e.g. `fit: natural` in the panel while the bend draws with `stretch`. `usePathEffectSettings` only pushes settings on a config *change*, so the panel and the canvas stay out of step until a control is touched.
- evidence: read
- severity: low
- fix: apps/site/demos/BendAlongLabDemo.tsx, apps/site/demos/pathEffectLab.tsx
- size: function
- cause: scene factory reads defaults, not the trial's config
- confidence: likely

## CanvasViewDemo's "overview" view misses part of the scene
- where: apps/site/demos/CanvasViewDemo.tsx:66 (OVERVIEW)
- scenario: the overview is 180×120 screen px at 0.18×, so it shows world x −200..800 and y −100..567. `makeRandomScene` places nodes at x ∈ [−200, 800) and y ∈ [−100, 700) with sizes up to 120, so right edges reach 920 and bottom edges 820. Any node with y above ~567 (about a sixth of them on average) is not drawn in the overview, and nodes near x 800 are clipped; the inset reads as a broken overview, the same defect `pipView`'s comment fixed for the PiP.
- evidence: read
- severity: low
- fix: apps/site/demos/CanvasViewDemo.tsx
- size: line
- cause: overview view sized for a smaller world than the scene generator
- confidence: sure

## A capture still in flight when AnnotationCaptureDemo unmounts leaks its blob URL
- where: apps/site/demos/AnnotationCaptureDemo.tsx:102 (onCapture), :117 (unmount effect)
- scenario: press "Capture PNG ×4" and navigate away before it resolves → the unmount cleanup runs `publish(null)` first, then `onCapture` calls `URL.createObjectURL` and stores it in module-scope `latest`, which nothing revokes until the demo mounts again and publishes something else (never, if it doesn't).
- evidence: read
- severity: low
- fix: apps/site/demos/AnnotationCaptureDemo.tsx
- size: function
- cause: module-scope publish has no mounted guard
- confidence: likely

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

<!-- done: 4 findings, files read: 21 -->
