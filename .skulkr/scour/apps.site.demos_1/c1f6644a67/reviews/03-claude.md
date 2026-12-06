## CanvasViewDemo's "overview" camera cuts off the lower and right part of the random scene it is meant to show
- where: apps/site/demos/CanvasViewDemo.tsx:68 (OVERVIEW)
- scenario: `makeRandomScene` places nodes at x ∈ [-200, 800) with widths up to 120, and y ∈ [-100, 700) with heights up to 120, so the scene spans about x -200..920 and y -100..820. `OVERVIEW` is `{ x: -200, y: -100, scale: 0.18 }` in a 180×120 box, so it shows only world x -200..800 and y -100..567. About a fifth of the nodes (any with y > 567), and the right edges of nodes near x 800, never appear in the overview. A view named as an overview should frame the whole scene's extent; it should use a scale of at most 120/920 ≈ 0.13, or be computed from the scene's bounds.
- evidence: read
- severity: low
- fix: apps/site/demos/CanvasViewDemo.tsx
- size: line
- cause: overview scale too large for the random scene's extent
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

<!-- done: 1 findings, files read: 21 -->
