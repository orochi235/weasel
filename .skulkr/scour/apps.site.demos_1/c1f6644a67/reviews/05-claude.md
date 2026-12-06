## ClipDemo's "save to JSON" drops the loaded clip's duration and ranges, so save → load changes the loop
- where: apps/site/demos/ClipDemo.tsx:84 (save)
- scenario: paste a clip with `"duration": 3600` (a hold after the last key) or `"ranges": {...}` and load it; the timeline plays with that duration. Press "save to JSON": `toClip({ tracks: [...handle.tracks()] })` writes only the tracks, so the duration and ranges are gone from the text, and loading that text back loops at 2700 ms instead of 3600. `toClip`'s own doc (packages/animator/src/timeline/clip.ts:333) says a running handle is read as `{ tracks: handle.tracks(), loop: handle.loop() }`, plus duration/ranges for a clip that carries them. Relatedly, the effect's `{ ...live, loop: true }` (line 64) overrides a loaded clip's own `loop`, so `"loop": 2` in the JSON is silently ignored.
- evidence: read
- severity: low
- fix: apps/site/demos/ClipDemo.tsx
- size: line
- cause: save passes a partial BoundClip to toClip
- confidence: likely

## AnnotationCaptureDemo leaks the object URL of a capture that resolves after unmount
- where: apps/site/demos/AnnotationCaptureDemo.tsx:100 (annotations.onCapture) with :117 (unmount cleanup)
- scenario: press "Capture PNG ×4" (an async rasterize at 4×) and navigate away before it resolves. The unmount cleanup `publish(null)` runs first; then `onCapture` calls `URL.createObjectURL` and stores it in module-scope `latest`, which nothing revokes until a later remount publishes again — and that remount first shows the stale capture from the previous visit. Should: a capture landing after unmount is revoked (or dropped) rather than published.
- evidence: read
- severity: low
- size: function
- cause: module-scope result store outlives the component that clears it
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

<!-- done: 2 findings, files read: 21 -->
