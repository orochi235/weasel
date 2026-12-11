## createLoupeActions' `loupe.pick` drops the click's own client point and picks at the last hover
- where: packages/loupe/src/actions.ts:173 (createLoupeActions)
- scenario: `createLoupePickAction` hands its `pick` the click's `{ x: clientX, y: clientY }`, but `createLoupeActions` wires it as `pick: () => input.pickAtPointer()`, throwing that point away; labkit's `pickAtPointer` (packages/labkit/src/loupe/lite/useLoupe.ts:241) then reads `pointerOnHost()`, the last point a hover saw. A click whose point differs from the last hover (a touch or pen tap with no hover before it, or a click after the pointer moved with no hover routed, e.g. while another hotkey action held the move) picks the color at the stale point rather than under the click. `LoupePickInput.pick` is documented to pick "at the click's client point, or wherever the host last saw the pointer when the click carries none"; this path always takes the fallback.
- evidence: read
- severity: low
- fix: packages/loupe/src/actions.ts, packages/labkit/src/loupe/lite/hostLoupe.ts, packages/labkit/src/loupe/lite/useLoupe.ts
- size: function
- cause: click point discarded at the adapter
- confidence: likely

## Files read
packages/loupe/src/actionParamSchema.ts
packages/loupe/src/actions.ts
packages/loupe/src/aim.ts
packages/loupe/src/canvasSource.ts
packages/loupe/src/eyedropper.ts
packages/loupe/src/geometry.ts
packages/loupe/src/index.ts
packages/loupe/src/model.ts
packages/loupe/src/pbt.fixture.ts
packages/loupe/src/sampler.ts
packages/loupe/src/zoomStops.ts

<!-- done: 1 findings, files read: 11 -->
