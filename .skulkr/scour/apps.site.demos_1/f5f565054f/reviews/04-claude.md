# Findings: apps.site.demos.part1_1

## Two mounted AnnotationCaptureDemos share one module-scope `paneRef`, so one captures the other's pane, and unmounting one blanks the other's base
- where: apps/site/demos/AnnotationCaptureDemo.tsx:18 (paneRef), :101 (render), :118 (targets/base)
- scenario: the module keeps a mount count (`mounts`) because more than one demo can be mounted at a time, but `paneRef` is a single `createRef` that every instance's `<div ref={paneRef}>` writes. With two instances mounted, `targets()` and `base()` in both read whichever div attached last, so capturing from the first lab exports the second lab's quadrants, at the second lab's hue. When either instance unmounts, React sets `paneRef.current = null`. The survivor's `base()` then returns `markup: ''` and its export comes out marks-only on a transparent background. Each mounted lab should capture its own pane.
- evidence: read
- severity: low
- fix: apps/site/demos/AnnotationCaptureDemo.tsx
- size: function
- cause: per-instance ref held at module scope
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

<!-- done: 1 findings, files read: 21 -->
