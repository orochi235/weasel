## Copy leaves a rejected clipboard write unhandled
- where: packages/loupe/src/actions.ts:122 (createLoupeCopyAction)
- scenario: A host implements the documented clipboard writer with `navigator.clipboard.writeText(hex).then(() => true)`. When clipboard permission is denied, the promise rejects, the refusal callback never shows the hex for manual copying, and the action produces an unhandled rejection.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: only fulfillment handled
- confidence: sure

## The combined action factory detaches the eyedropper state method from its input
- where: packages/loupe/src/actions.ts:237 (createLoupeActions)
- scenario: A host implements `dropping() { return this.enabled; }` on its input object with `enabled: true`. The action reads that method on a new object without `enabled`, so clicks fall through despite the eyedropper being on. A later replacement of the method on the live input is also ignored.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: captured unbound method
- confidence: sure

## A clean source redraw can inherit an old capture's taint
- where: packages/loupe/src/canvasSource.ts:216 (createCanvasSource.capture)
- scenario: Retain a 2D canvas source for a magnifier that only draws `frame()`. Capture a frame containing a cross-origin image without CORS, then reset the source canvas to its same dimensions, draw clean content and capture again. The snapshot stays tainted because its dimensions were unchanged and `pixel()` never probed the earlier frame. Drawing the second frame to another canvas taints that canvas even though the source is now clean.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: snapshot origin state persists across captures
- confidence: sure

## Switching aim mode can leave the color at the old aim
- where: packages/loupe/src/model.ts:261 (createLoupeModel.setAimMode)
- scenario: On a synchronous overlay surface that does not cover its source, aim at a blue point while the lens center sits over red. Switch to Glass. The aim and immediate pick now address red, but the readout remains blue and the color callback never fires unless another operation explicitly resamples.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: aim mode changes redraw without scheduling a sample
- confidence: sure

## Reading the color leaves a restored pin's deferred sample pending
- where: packages/loupe/src/model.ts:239 (createLoupeModel.color)
- scenario: Restore a pin with `holdPin` while a synchronous surface is hidden, then show the lens and read `model.color` to paint the readout. The documented next call that finds the pin visible should sample it. Repeated reads return the previous color or null until a method that runs `settle` is called.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: getter bypasses deferred sampling
- confidence: sure

## Reading a model after its surface is gone leaves teardown pending
- where: packages/loupe/src/model.ts:234 (createLoupeModel getters)
- scenario: A host removes a surface and consequently stops landing frames. A readout keeps reading `model.color` or `model.aim`. The documented next model access should trigger teardown, but none of the getters checks `gone()`, so the frame subscription remains registered and the consumer's disposal hook never runs on this path.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: getters bypass the lifetime check
- confidence: sure

## A color callback can lose a newly restored pin's pending read
- where: packages/loupe/src/model.ts:211 (createLoupeModel.settle)
- scenario: After a framed loupe samples a new pin, its `onColorChange` restores a different pin with `holdPin`. That schedules a sample for the next frame, but the first frame's settling code subsequently clears the pending flag. The second pin draws on later frames with the first pin's readout until an explicit resample.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: pending state cleared after invoking consumer code
- confidence: sure

## A leave during the loupe's aim callback can be overwritten by the same hover
- where: packages/loupe/src/eyedropper.ts:71 (createEyedropperModel.hover)
- scenario: Wire a synchronous loupe's color callback to close an eyedropper panel and call the eyedropper's `leave()`. An eyedropper hover aims the loupe, the callback clears the hover color, and the original hover then takes a new freshness token and publishes a color after the leave.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: hover freshness token acquired after notifying consumer code
- confidence: sure

## Ellipse intersection misses contacts between the sampled rim angles
- where: packages/loupe/src/reticle.ts:62 (outlinesOverlap)
- scenario: Compare two circles of radius 50 with centers separated by 99.99 px along angle π/64, midway between adjacent rim samples. The circles overlap, but neither center is inside the other and the sampled rim points on both sides miss the narrow overlap. The helper returns false despite its overlap contract.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: fixed angular samples used as intersection test
- confidence: sure

## Nearly opaque layers can hide a bottom layer that changes the output byte
- where: packages/loupe/src/sampler.ts:43 (compositeOver and createSampler)
- scenario: Composite black at alpha 254 over red-channel 100 at alpha 128, over opaque white. The first two layers reach the opacity cutoff. Their straight red rounds to 0. Including the white gives a red byte of 1, so the sampler returns the wrong hex and never invokes the white source.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: rounded opacity used to terminate color compositing
- confidence: sure

## A failed first retain can leave a captured frame held with zero readers
- where: packages/loupe/src/canvasSource.ts:259 (createCanvasSource.retain)
- scenario: An on-demand WebGL source uses the documented synchronous redraw callback and captures its frame, then the draw callback throws during its remaining work. `retain()` throws and returns no release handle. The reader count rolls back to zero, but `frame()` still returns the snapshot and the source retains its backing store until a future successful retain and release.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: reader rollback leaves capture state intact
- confidence: sure

## The surface type accepts one-way pin transforms that construction rejects
- where: packages/loupe/src/model.ts:55 (LoupeSurface)
- scenario: A typed surface implements `worldAt` for a camera conversion and omits its inverse `pointFor`. This satisfies `LoupeSurface`, but `createLoupeModel` throws even in the default Follow mode. The documented requirement to supply both methods together can be enforced when the surface is typed.
- evidence: read
- severity: low
- fix: packages/loupe/src/aim.ts
- size: design
- cause: paired transforms declared independently optional
- confidence: sure

## Files read

packages/loupe/src/actionParamSchema.ts
packages/loupe/src/actions.ts
packages/loupe/src/aim.ts
packages/loupe/src/canvasSource.ts
packages/loupe/src/eyedropper.ts
packages/loupe/src/geometry.ts
packages/loupe/src/imageSize.ts
packages/loupe/src/index.ts
packages/loupe/src/model.ts
packages/loupe/src/pbt.fixture.ts
packages/loupe/src/reticle.ts
packages/loupe/src/sampler.ts
packages/loupe/src/zoomStops.ts

<!-- done: 12 findings, files read: 13 -->
