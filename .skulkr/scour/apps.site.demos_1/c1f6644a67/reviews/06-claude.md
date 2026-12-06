## Stagger fade recreates effect entries for cards undone mid-fade, leaving them in `effects` for good
- where: apps/site/demos/AnimationDemo.tsx:162 (addBatch, stagger onTick → getEffect)
- scenario: click "Add 5 (staggered fade-in)", then Undo inside the ~550 ms the stagger runs. The cards leave the scene and `usePruneCardEffects` drops their entries. The stagger's `onTick` keeps calling `getEffect(id)`, which creates a fresh `{ scale: 1, alpha }` entry for each removed id. Nothing prunes them again until the scene next changes, and Redo then brings the cards back at whatever alpha the stale entry held, not faded in. The tick should write only an entry that already exists (`effects.current.get(id)`), or the stagger should be canceled when its cards go.
- evidence: read
- severity: low
- size: line
- cause: getEffect creates on read inside an animation callback
- confidence: likely

## A capture that resolves after the demo unmounts leaves an unrevoked blob URL in module scope
- where: apps/site/demos/AnnotationCaptureDemo.tsx:104 (annotations.onCapture → publish)
- scenario: start "Capture PNG ×4" and navigate away before it resolves. The unmount effect has already run `publish(null)`. When the capture lands, `onCapture` calls `publish` with a new `URL.createObjectURL(...)` that is held in module-scope `latest`. No mounted component shows it and nothing revokes it until the demo mounts again and later unmounts. Each such capture keeps a ×4 PNG blob alive. `publish` should drop results that arrive while the demo is not mounted.
- evidence: read
- severity: low
- size: function
- cause: module-scope result store with no mounted guard
- confidence: likely

## A failed load's error message survives a later successful save
- where: apps/site/demos/ClipDemo.tsx:84 (save)
- scenario: type invalid JSON and click "load the JSON". The error shows. Then click "save to JSON": the textarea is replaced with the live clip's valid JSON, but `error` is never cleared, so the toolbar still reports a parse error about text that is gone. `save` should `setError('')` when it rewrites the text.
- evidence: read
- severity: low
- size: line
- cause: error state cleared only on load
- confidence: sure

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

<!-- done: 3 findings, files read: 21 -->
