## Grid demo's `cols` field has no integer step, so a pinned fractional column count draws a short grid and a fractional caption
- where: apps/site/demos/AutoControlsDemo.tsx:47 (grid config `cols`)
- scenario: pin Columns by dragging its slider; `f.number(6).range(1, 16)` declares no `.step(1)`, so if the control's default step is not 1 a value like 6.5 is stored. `gridBars(width, 6.5, gap)` sizes each cell for 6.5 columns but `Array.from({ length: 6.5 })` makes 6 bars, leaving a gap on the right, and the auto caption reads "6.5 across" (`WORDS[6.5]` is undefined). Columns should be a whole count.
- evidence: read (the demo); I did not confirm labkit's default number step
- severity: low
- fix: apps/site/demos/AutoControlsDemo.tsx
- size: line
- cause: integer field declared without `.step(1)`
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
