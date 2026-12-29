## A reentrant loupe lookup can start a read after eyedropper teardown
- where: packages/loupe/src/eyedropper.ts:79 (createEyedropperModel.hover)
- scenario: Removing a loupe while the eyedropper stays active makes sourceAt detect gone and invoke the loupe's onDispose. If that callback disposes the eyedropper, hover and pick both still start opts.sample, which can issue a GPU readback against the surface being torn down. Both paths should stop before starting that read. Hover already checks its ticket when aimAt triggers teardown.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: no freshness check after sourceAt
- confidence: sure

## A loupe created in Glass mode never samples its initial aim on its own
- where: packages/loupe/src/model.ts:247 (createLoupeModel)
- scenario: Construct the model in Glass mode with an already placed lens and a sampling surface that emits frames. The aim is the lens center, but even after the first frame the readout is null. Startup queues a read only for a pin, and ordinary aimAt calls are ignored in Glass mode. The model should queue the initial center for sampling as it does the initial pin.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: startup sampling checks only pinned mode
- confidence: sure

## A settled Glass or pinned readout stops following the aim across frames
- where: packages/loupe/src/model.ts:245 (createLoupeModel)
- scenario: Switch a framed model to Glass and let it sample a red patch. Move the lens over a blue patch and land another frame. The aim and pick now use the blue patch, while color stays red because the frame callback samples only when owed. A pinned aim moving across the surface with its camera can likewise keep the previous surface color. A painter has to add its own resampling observer to keep the model's readout current.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: frame callback ignores changes to computed aim
- confidence: sure

## Clearing the readout while hidden leaves a framed loupe empty when shown again
- where: packages/loupe/src/model.ts:329 (createLoupeModel.resample)
- scenario: Aim at a colored point and let the framed surface land the sample. Hide the lens and call resample to clear its color, then show it and land a fresh frame with the pointer still. The readout stays null since clearing the color never sets owed. The newly visible frame should restore the readout for the existing aim.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hidden resample clears color without scheduling its replacement
- confidence: sure

## An axis-aligned leader from a collapsed lens can have NaN endpoints
- where: packages/loupe/src/reticle.ts:32 (rimReach)
- scenario: placeBand supports a host of zero width and can supply a zero-width box. Put a disjoint reticle directly above that box. The direction has ux = 0, so rimReach divides 0 by the collapsed half-width and leaderBetween returns an endpoint with NaN coordinates. The rim distance along that line should use the remaining height.
- evidence: read
- severity: low
- fix:
- size: line
- cause: radial division treats a zero component over a zero axis as NaN
- confidence: sure

## An asynchronous sampler can composite layers from different points
- where: packages/loupe/src/sampler.ts:102 (createSampler.rgba)
- scenario: A caller reuses a mutable point for pointer motion and calls rgba while a translucent top layer is doing an asynchronous readback. After the caller updates the point for the next move, the first read resumes and passes the updated coordinates to the bottom layer. One result blends pixels from two points even though rgba was called to sample one point.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the asynchronous continuation retains a mutable position
- confidence: sure

## The retain documentation promises an automatic hold that canvasPixelSource never takes
- where: packages/loupe/src/canvasSource.ts:66 (CanvasSource.retain documentation)
- scenario: A reader follows the interface documentation saying canvasPixelSource holds the source as long as it reads. It wraps a non-preserved WebGL source and samples it after capture, with no separate retain. The source still has zero readers, so capture skips the copy and the sampler sees no color. The interface should tell the caller to hold the source explicitly, as the canvasPixelSource documentation does.
- evidence: read
- severity: low
- fix:
- size: line
- cause: conflicting ownership documentation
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

<!-- done: 7 findings, files read: 13 -->
