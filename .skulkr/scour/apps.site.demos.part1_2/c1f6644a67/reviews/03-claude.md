## ClockDemo's "Time in pass" slider at its max jumps the clock into the next pass instead of holding the pass's end
- where: apps/site/demos/ClockDemo.tsx:56 (ClockDemo, Slider onInput)
- scenario: drag the slider thumb to its right end (value 3000) on pass N → `clock.seek(N * 3000 + 3000)` lands on the start of pass N+1 (pass reads N+1, phase 0), so the thumb snaps back to 0 under the pointer and the `pass` readout increments; with rate 0 (after "Ease to a stop") the clock stays there. It should stand at the end of pass N, which `seekInPass` in `@weasel-js/clock` (packages/clock/src/hold.ts:14) does by seeking `passStart + length` with `'end'`. The demo hand-rolls the pass-relative seek, answering the boundary differently from the clock package's own helper.
- evidence: read
- severity: medium
- fix: apps/site/demos/ClockDemo.tsx
- size: line
- cause: hand-rolled seek ignores the pass-end edge
- confidence: likely

## Files read
apps/site/demos/ClockDemo.module.css
apps/site/demos/ClockDemo.tsx
apps/site/demos/ClothWarpLabDemo.tsx
apps/site/demos/ColorMatrixDemo.module.css
apps/site/demos/ColorMatrixDemo.tsx
apps/site/demos/CompoundPathsDemo.module.css
apps/site/demos/CompoundPathsDemo.tsx
apps/site/demos/ContextMenuDemo.tsx
apps/site/demos/CursorDemo.module.css
apps/site/demos/CursorDemo.tsx
apps/site/demos/CurvatureCombLabDemo.tsx
apps/site/demos/CurveLabDemo.tsx
apps/site/demos/CustomShaderDemo.module.css
apps/site/demos/CustomShaderDemo.tsx
apps/site/demos/D3SortableDemo.tsx
apps/site/demos/DebugOverlayDemo.tsx
apps/site/demos/DemoStage.tsx
apps/site/demos/DevtoolsDemo.module.css
apps/site/demos/DevtoolsDemo.tsx
apps/site/demos/DiagramClustersDemo.tsx
apps/site/demos/DiagramDataDemo.tsx
apps/site/demos/DiagramDrawOnDemo.tsx
apps/site/demos/DiagramDropDemo.module.css
apps/site/demos/DiagramDropDemo.tsx
apps/site/demos/DiagramEdgesDemo.tsx
apps/site/demos/DiagramElkDemo.tsx
apps/site/demos/DiagramLayoutDemo.tsx

<!-- done: 1 findings, files read: 27 -->
