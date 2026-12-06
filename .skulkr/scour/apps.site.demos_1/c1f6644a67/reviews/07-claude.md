## ClipDemo's "save to JSON" lets a `toClip` throw escape the click handler, while "load" reports its errors
- where: apps/site/demos/ClipDemo.tsx:80 (save)
- scenario: `toClip` is documented to throw, naming the track, on anything a clip cannot hold (a value JSON would not read back, a non-finite time, an unnamed function). The timeline editor below the canvas edits the live tracks, so when an edit leaves the timeline in such a state, clicking "save to JSON" throws out of the React event handler. The result is an uncaught error in the console, the text is left unchanged, and the `error` span shows nothing, or still shows a stale message from an earlier load. `load` wraps its work in try/catch and writes the message to `error`; `save` should do the same, and clear `error` when it succeeds.
- evidence: read (packages/animator/src/timeline/clip.ts:332-348 documents the throws)
- severity: low
- fix: apps/site/demos/ClipDemo.tsx
- size: function
- cause: missing try/catch on one of two parallel paths
- confidence: likely

## AnnotationCaptureDemo's `base()` returns empty markup when the pane is not mounted, and that makes the capture throw instead of exporting the marks
- where: apps/site/demos/AnnotationCaptureDemo.tsx:110 (targets → base)
- scenario: `paneRef.current?.querySelector('svg')?.outerHTML ?? ''` gives `''` when the ref is null, for example when an export runs while the trial's pane is not rendered. labkit's `nestBaseSvg` then throws "a target's `base()` returned markup that is not an <svg> document". The comment just above says a target with no base still exports its marks over transparency. Returning no base (`undefined`) when the svg is missing would give that behavior.
- evidence: read (packages/labkit/src/annotations/capture.ts:37-42)
- severity: low
- size: line
- cause: empty-string fallback instead of no base
- confidence: likely

## AnnotationCaptureDemo can leave an object URL that is never revoked when a capture finishes after the demo unmounts
- where: apps/site/demos/AnnotationCaptureDemo.tsx:103 (annotations.onCapture) and :121 (unmount effect)
- scenario: Click "Capture PNG ×4" and then navigate away before the rasterization resolves. The unmount cleanup `publish(null)` runs first. When the capture resolves, `onCapture` calls `URL.createObjectURL` and stores the URL in module-scope `latest`. Nothing is mounted to show it or revoke it, so the blob stays alive until the demo is mounted again and something publishes. It is bounded to one blob at a time.
- evidence: read
- severity: low
- size: function
- cause: module-scope state outliving the component, with no mounted guard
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

<!-- done: 3 findings, files read: 21 -->
