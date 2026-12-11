## `createLoupeActions` drops the click's own point, so `loupe.pick` picks wherever the last hover left the pointer
- where: packages/loupe/src/actions.ts:171 (createLoupeActions)
- scenario: the eyedropper is on and a click arrives with `clientX`/`clientY` but no hover has run at that point first (a touch tap, whose pointerdown carries no prior hover; or a click right after the pointer re-enters, before a hover dispatch). `createLoupePickAction` passes `{ x, y }` to `pick`, but `createLoupeActions` wires it as `pick: () => input.pickAtPointer()`, discarding the point; labkit's `pickAtPointer` (packages/labkit/src/loupe/lite/useLoupe.ts:241) reads `pointerOnHost()`, the last hovered point, so the pick lands on a stale point or on nothing. `LoupePickInput.pick` documents "the click's client point, or wherever the host last saw the pointer when the click carries none": the standalone action honors that, the bundled one does not, so the same decision is answered two ways.
- evidence: read
- severity: medium
- fix: packages/loupe/src/actions.ts, packages/labkit/src/loupe/lite/hostLoupe.ts, packages/labkit/src/loupe/lite/useLoupe.ts
- size: function
- cause: `LoupeInputApi.pickAtPointer` takes no point
- confidence: likely

## The model's `pick(p)` maps a point outside the lens through it, where `sourceAt` answers `p` itself
- where: packages/loupe/src/model.ts:271 (createLoupeModel → pick)
- scenario: a caller does `model.pick({ x, y })` with a point the lens does not cover (a click beside a stationary lens). `pick` runs `throughLens` without checking `surface.covers(p)`, so `loupeSourcePoint` extrapolates the lens mapping and samples a point `(p − center) / factor` from the aim: a color from somewhere unrelated to the click. `sourceAt(p)` handles that same point as "not covered → `p` itself", so the model answers "what is at `p`" two ways. labkit's own caller guards with `insideLens`, but the public `LoupeModel.pick` has no such guard.
- evidence: read
- severity: low
- size: line
- cause: missing `covers(p)` check in `pick`
- confidence: sure

## A model made `aimMode: 'pinned'` never samples its pin until something else moves the aim
- where: packages/loupe/src/model.ts:197 (createLoupeModel)
- scenario: `createLoupeModel({ surface, aimMode: 'pinned' })` pins the origin, but `aimUnsampled` starts `false` and nothing calls `aimed()`, so on a framed surface `settle` never samples and on an unframed one `ended()` has nothing owed. `color` stays `null` and `onColorChange` never fires for the pinned point until `holdPin`, `pinAt`, a mode change or an explicit `resample()`; the same model after `pinAt(origin)` reports the color.
- evidence: read
- severity: low
- size: line
- cause: initial pin not marked unsampled
- confidence: sure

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

<!-- done: 3 findings, files read: 11 -->
