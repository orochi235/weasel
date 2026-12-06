## ClockDemo's "Time in pass" slider at its right end seeks into the next pass, and every further input there adds another pass
- where: apps/site/demos/ClockDemo.tsx:56 (ClockDemo, Slider onInput)
- scenario: pause the clock (rate 0×), drag the thumb to the right end (value 3000). `clock.seek(clock.pass * 3000 + 3000)` uses the default `line = 'start'`, which `Clock.seek` documents as "the start of the later" pass (packages/clock/src/types.ts:88-90). So `pass` goes up by one, `phase` becomes 0, and the thumb jumps to the left end while the pointer is still on the right. Each input event that arrives at max after that (holding the thumb at the end, a key press of End or →) reads the new `pass` and moves one pass further, so the `pass` readout keeps climbing. Expected: the thumb stays at the end of the current pass (`seek(…, 'end')` when the value equals `PASS_MS`, giving phase 1).
- evidence: read (packages/clock/src/clock.ts:187-197 sets `run.edge = line === 'end'` and nothing else)
- severity: medium
- size: line
- cause: boundary seek without `'end'` line
- confidence: sure

## D3SortableDemo's "shuffle" can't reshuffle: clicking the selected chip goes back to "index"
- where: apps/site/demos/D3SortableDemo.tsx:124 (D3SortableDemoInner, SegmentedBar onChange)
- scenario: click "shuffle", wait for the animation to finish, click "shuffle" again. With `allowDeselect`, the second click deselects, `onChange(null)` → `setSortKey('index')`, and the bars go back to index order instead of shuffling again. Getting a new shuffle means clicking another order first. Because `items` is memoized on `sortKey`, a repeat shuffle can't happen at all while the key stays `'shuffle'`. Expected: each click on shuffle sets a new random order.
- evidence: read
- severity: low
- size: function
- cause: one-shot action modeled as a sticky choice
- confidence: likely

## CustomShaderDemo's Ripple panel stays blank for good after one failed texture load, even after a remount
- where: apps/site/demos/CustomShaderDemo.tsx:59 (useWeaselMarkTexture)
- scenario: the weasel mark image fails to load once (a flaky network). `loadWeaselMark` clears `markLoad` so a retry could start, but the hook's effect has `[]` deps and only logs the error, so the mounted panel stays `disabled` (draws nothing). Nothing ever calls the loader again on this mount, so the clearing only helps a later remount. Expected: either retry or show the failure. Presses on the disabled panel still add ripples, which no one can see.
- evidence: read
- severity: low
- size: function
- cause: no retry path after load error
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

<!-- done: 3 findings, files read: 27 -->
