## LoupeModel.sourceAt ignores a surface that reports the lens gone, so an eyedropper pick can read through a lens nobody sees
- where: packages/loupe/src/model.ts:264 (createLoupeModel → sourceAt)
- scenario: the painter takes the lens away (surface.gone() → true) without calling dispose, and its `lens()`/`covers()` still answer from the last rect. The next call into the model is `eyedropper.pick(p)` (a click with no hover in between, e.g. a keyboard-triggered pick or a click right after the lens was removed). `pick` → `sourceFor` → `loupe.sourceAt(p)`: `disposed` is still false and `dead()` is never asked, so a point the dead lens "covered" is mapped through `throughLens` and the eyedropper samples a magnified-source point instead of `p` (or answers null where that point is "under the lens"). Every other entry point (`aimAt`, `pick`, `setFactor`, `resample`…) checks `dead()` and would have torn down and answered for `p` itself.
- evidence: read
- severity: low
- fix: packages/loupe/src/model.ts
- size: line
- cause: missing `dead()` check in one entry point
- confidence: likely

## A surface whose subscribeFrame calls back synchronously throws a ReferenceError from createLoupeModel when the lens is already gone
- where: packages/loupe/src/model.ts:179 (createLoupeModel, frame subscription)
- scenario: `surface.subscribeFrame(fn)` invokes `fn` once on subscribe (an emitter that replays the last frame) while `surface.gone()` is true. `fn` → `dead()` (hoisted) → `teardown()`, but `teardown` is a `const` declared after the `subscribeFrame` call, so it is still in its temporal dead zone → `ReferenceError: Cannot access 'teardown' before initialization` thrown out of `createLoupeModel`. Should tear down (or simply not run) instead.
- evidence: read
- severity: low
- fix: packages/loupe/src/model.ts
- size: line
- cause: callback registered before the functions it reaches are initialized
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

<!-- done: 2 findings, files read: 11 -->
