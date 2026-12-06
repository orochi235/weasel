## Dragging the ClockDemo slider to its end jumps the clock into the next pass
- where: apps/site/demos/ClockDemo.tsx:56 (ClockDemo, Slider onInput)
- scenario: drag the "Time in pass" thumb to the right end (value 3000) → `clock.seek(pass * 3000 + 3000)` with the default `line = 'start'` leaves `run.edge` false, so `passAt` reads the boundary as the start of pass+1 with phase 0 (packages/clock/src/clock.ts:187-193, place.ts:3-4). The `pass` readout increments and the thumb snaps back to 0 under the pointer; each further input at the max advances one more pass. It should hold at the current pass's end, which `seek(…, 'end')` gives (the same fix just landed for labkit's HeldClock, commit 4e87690936).
- evidence: read
- severity: medium
- size: line
- cause: seek to a pass boundary without `'end'`
- confidence: likely

## Under `?frozenTime`, Plasma's hover and Ripple's press never repaint
- where: apps/site/demos/CustomShaderDemo.tsx:98-106 (Panel, shader layer)
- scenario: open the demo with `?frozenTime=2` (rate 0) and move over Plasma or click Ripple → `setMouse`/`setRipples` re-render React, but the shader layer is memoized without the uniforms and repaints only on `clock.onFrame`, which a clock fires only when `elapsed` changes (packages/clock/src/clock.ts:117-118). So the uniforms are read at no paint and the panel stays as it was; the same happens whenever the registry has the clock stopped. A uniform change should invalidate the layer (subscribe to it as well as to the clock's frames).
- evidence: read
- severity: low
- size: function
- cause: layer subscribes to clock frames only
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

<!-- done: 2 findings, files read: 27 -->
