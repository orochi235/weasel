## Two mounted AnnotationCaptureDemos share one module-scope pane ref, so one captures the other's pane
- where: apps/site/demos/AnnotationCaptureDemo.tsx:18 (paneRef), :102-118 (targets / base)
- scenario: the module counts mounts (`mounts`) precisely so more than one demo can be live, but `paneRef` is a single module-scope `createRef` that every mounted instrument's `<div ref={paneRef}>` writes to. With two demos on a page (e.g. the site page plus a docs preview), the last-mounted one owns `paneRef.current`; capturing from the first exports the second's SVG as its base, at the second's hue, and positions its marks against the wrong element. If the later one unmounts first, `paneRef.current` becomes null and the survivor's capture exports marks on a blank base. Each mount should get its own ref, or the target should resolve its pane from the lab's own root.
- evidence: read
- severity: low
- fix: apps/site/demos/AnnotationCaptureDemo.tsx
- size: function
- cause: per-mount DOM ref held at module scope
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
