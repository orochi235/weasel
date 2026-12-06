## PTouchLabelDemo leaves a stale preview error on the status line after a later render succeeds
- where: apps/site/demos/PTouchLabelDemo.tsx:72 (PTouchLabelDemo, preview effect)
- scenario: an edit makes `renderLabel` reject (status shows the error); the next edit renders fine and the preview canvas updates, but the success path never clears or replaces `status`, so the line keeps reporting an error the preview no longer has.
- evidence: read
- severity: low
- size: line
- cause: success path does not reset status
- confidence: sure

## PaintKindsDemo hand-rolls `commandFill` and emits a fill with an undefined paint
- where: apps/site/demos/PaintKindsDemo.tsx:20 (swatches)
- scenario: `fill: { paint: commandPaint(paint, box) ?? undefined }` re-answers what `commandFill` (packages/renderer/src/patterns/commandPaint.ts:23) already decides; when the paint can't be resolved the demo hands the renderer `{ paint: undefined }` instead of no fill, where `commandFill` answers `null`. A demo is the reference for this call, so it teaches the duplicate.
- evidence: read
- severity: low
- size: line
- cause: duplicate of an existing helper
- confidence: sure

## Files read
apps/site/demos/MenuDemo.tsx
apps/site/demos/MermaidKindsDemo.tsx
apps/site/demos/MinimapDemo.module.css
apps/site/demos/MinimapDemo.tsx
apps/site/demos/ModesDemo.module.css
apps/site/demos/ModesDemo.tsx
apps/site/demos/MoveSnapDemo.tsx
apps/site/demos/MultiSelectDemo.tsx
apps/site/demos/PTouchLabelDemo.module.css
apps/site/demos/PTouchLabelDemo.tsx
apps/site/demos/PageGridDemo.module.css
apps/site/demos/PageGridDemo.tsx
apps/site/demos/PaintDemo.module.css
apps/site/demos/PaintDemo.tsx
apps/site/demos/PaintKindsDemo.module.css
apps/site/demos/PaintKindsDemo.tsx
apps/site/demos/PanZoomDemo.tsx
apps/site/demos/ParallaxDemo.tsx
apps/site/demos/PathAnchorEditDemo.tsx
apps/site/demos/PathConstraintsLabDemo.module.css
apps/site/demos/PathConstraintsLabDemo.tsx
apps/site/demos/PathDirectionLabDemo.tsx
apps/site/demos/PathMotionDemo.tsx
apps/site/demos/PathPoseDemo.tsx

<!-- done: 2 findings, files read: 24 -->
