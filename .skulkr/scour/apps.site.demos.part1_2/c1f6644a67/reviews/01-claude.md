## Under `?frozenTime`, the Plasma and Ripple panels never repaint for pointer moves or presses
- where: apps/site/demos/CustomShaderDemo.tsx:98 (Panel, layer `subscribe: clock.onFrame`)
- scenario: open the demo with `?frozenTime=2`, so the clock opens at rate 0. Move the pointer over Plasma or click Ripple. `setMouse` / `setRipples` re-render the demo, but the shader layer's memo deps (`program, disabled, title, uniformsRef, clock`) don't change and its only repaint signal is `clock.onFrame`. A paused clock emits no frames: `hub.frames.emit` fires only when `elapsed` changed or the run was marked changed (packages/clock/src/clock.ts:117). So the new uniforms are never painted. Plasma's glow stays at the center and no ripple appears, where the frozen frame should still follow input. The same gap opens whenever the clock stands still for any other reason. The uniforms are read "at each paint" through `uniformsRef`, but nothing asks for a paint when they change.
- evidence: read
- severity: low
- fix: apps/site/demos/CustomShaderDemo.tsx
- size: function
- cause: layer repaint tied only to clock frames
- confidence: likely

## Clicking the selected sort order jumps to `index`, and `shuffle` can never be reshuffled
- where: apps/site/demos/D3SortableDemo.tsx:117 (D3SortableDemoInner, SegmentedBar `allowDeselect` + `onChange`)
- scenario: with `desc` selected, click `desc` again. `allowDeselect` reports `null`, and `onChange` maps that to `setSortKey('index')`, so the bars re-sort to index order even though the user picked the same order again. With `shuffle` selected, clicking `shuffle` also lands on `index` and never deals a new random order. Picking `shuffle` from another order and then clicking it again un-shuffles it. The intended behavior is a fresh shuffle on each click, or no change for the other orders. `items` is memoized on `sortKey` alone, so a repeated `shuffle` could not reshuffle even without the deselect.
- evidence: read
- severity: low
- size: function
- cause: deselect mapped to a different order; shuffle keyed on unchanged state
- confidence: sure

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
