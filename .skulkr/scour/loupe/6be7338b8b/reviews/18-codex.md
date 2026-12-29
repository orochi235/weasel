## The eyedropper drops a color that the loupe can sample under its own lens
- where: packages/loupe/src/model.ts:324 (sourceAt)
- scenario: Share the same synchronous artwork sampler between the loupe and eyedropper as shown in the README, with a stationary lens whose surface implements samplesUnder. Click the middle of the lens while the aim is under its body. The readout and LoupeModel.pick see the artwork there, but EyedropperModel receives null from sourceAt and skips sampling. model.test.ts explicitly exercises both outcomes, and the shared-sampler example promises that the click takes the readout color.
- evidence: read
- severity: medium
- fix: packages/loupe/src/eyedropper.ts, packages/loupe/src/model.test.ts
- size: design
- cause: sourceAt checks coverage without consulting samplesUnder
- confidence: sure

## Releasing either Shift key ends peek while the other Shift is still held
- where: packages/loupe/src/actions.ts:267 (createLoupeActions)
- scenario: Configure peekKey as Shift, hover the host, press both physical Shift keys and release one. Routing holds a separate ongoing handle for each physical key. The first handle to end clears the host's peek flag even though the other matching key is still down.
- evidence: read
- severity: low
- size: function
- cause: independent held-key handles share a boolean without counting active holds
- confidence: sure

## A loupe opened in Glass mode leaves its initial aim unsampled
- where: packages/loupe/src/model.ts:247 (createLoupeModel)
- scenario: Construct a Glass loupe on a visible lens with a valid color under its center and a subscribeFrame surface. Even after frames land, color stays null while pick() reads the artwork at the center. The constructor queues a read for an initial pin only, and pointer aims are ignored in Glass.
- evidence: read
- severity: medium
- size: line
- cause: the constructor skips the initial sample for an already-aimed Glass loupe
- confidence: sure

## A pin restored while hidden stays unsampled on a frameless surface that only receives eyedropper picks
- where: packages/loupe/src/model.ts:322 (sourceAt)
- scenario: Hide a frameless lens, restore a pin at a new artwork point with holdPin, and show it again. An attached EyedropperModel can call sourceAt to pick while the lens is visible, but that entry point skips the pending sample and the readout still shows the old pin's color. holdPin promises to sample on the next call that finds the new pin visible.
- evidence: read
- severity: low
- size: line
- cause: sourceAt bypasses the frameless pending-sample check
- confidence: sure

## An asynchronous sampler can composite pixels from two pointer positions into one color
- where: packages/loupe/src/sampler.ts:102 (createSampler)
- scenario: Pass a mutable pointer point to sample() over a translucent asynchronous WebGPU layer and an opaque canvas layer. Reuse the point for the next pointer move while the GPU read is pending. The GPU layer reads the original point, but when its result lands the canvas layer reads the updated coordinates. A direct sampler caller receives a composite that does not describe the original point.
- evidence: read
- severity: medium
- size: line
- cause: asynchronous traversal retains the caller's mutable coordinates
- confidence: sure

## A zero-size outline produces NaN leader endpoints
- where: packages/loupe/src/reticle.ts:32 (rimReach)
- scenario: Use the zero-size lens placement that placeBand documents for a host with no room, and ask leaderBetween to connect it to a horizontally separated reticle. The zero-height axis computes 0 / 0, so the rim distance and endpoint become NaN. The collapsed outline has zero reach and the endpoint should be its center if a leader is drawn.
- evidence: read
- severity: low
- size: line
- cause: division by a zero extent along a zero direction component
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

<!-- done: 6 findings, files read: 13 -->
