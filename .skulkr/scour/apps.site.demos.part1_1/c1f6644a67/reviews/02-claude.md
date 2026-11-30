## A card removed mid-animation gets its effect entry recreated, and it is never pruned
- where: apps/site/demos/AnimationDemo.tsx:162 (AnimationCards, addBatch stagger onTick), also :132 (breathing onTick)
- scenario: click "Add 5 (staggered fade-in)", then click Undo inside the ~550 ms fade. The undo prunes the five entries (`usePruneCardEffects` runs on the scene change), but the stagger tween is never canceled. Its `onTick` calls `getEffect(id)`, which calls `effects.current.set(id, …)` again for ids the scene no longer holds. Those entries stay in the map until some later scene change happens to prune them. The tween should stop or write only to an existing entry (`effects.current.get(id)`), so a removed card leaves nothing behind.
- evidence: read (cardEffects.ts prunes only from `scene.subscribe`)
- severity: low
- fix: apps/site/demos/AnimationDemo.tsx
- size: line
- cause: onTick uses a get-or-create on a pruned map
- confidence: likely

## A capture that resolves after the demo unmounts leaks its object URL and shows up on the next visit
- where: apps/site/demos/AnnotationCaptureDemo.tsx:96 (onCapture → publish), :115 (unmount cleanup)
- scenario: click "Capture PNG ×4" and leave the page before the capture resolves. The unmount cleanup `publish(null)` has already run, so `onCapture` then calls `URL.createObjectURL` and stores the result in module-scope `latest`. Nothing revokes that URL, and when the demo mounts again it shows that stale image as "The last capture". The cleanup should also drop late results, for example with a mounted flag or a generation check in `publish`.
- evidence: read
- severity: low
- size: function
- cause: module-scope state outlives the mount it was cleared for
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
