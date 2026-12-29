## Eyedropper and loupe disagree about sampling beneath the lens
- where: packages/loupe/src/model.ts:324 (createLoupeModel.sourceAt)
- scenario: A stationary vector lens covers both a clicked point and the artwork it magnifies at that point, and its surface returns true from samplesUnder for the artwork. model.pick(click) reads the artwork, but an eyedropper with the same sampler and model gets null from sourceAt and skips the read. Both should allow the read when the surface can sample the underlying artwork.
- evidence: read
- severity: medium
- size: line
- cause: sourceAt checks coverage without the samplesUnder exception
- confidence: sure

## A loupe created in Glass mode leaves its first color unread
- where: packages/loupe/src/model.ts:247 (createLoupeModel)
- scenario: Create a model with aimMode 'glass' over a stationary lens whose center is drawable and whose surface samples underneath it. Its aim and pick() already resolve to the lens center, but even the first landed frame leaves color null. Switching an otherwise identical live model into Glass queues the center sample. Creating it in Glass should also queue that sample.
- evidence: read
- severity: medium
- size: line
- cause: initialization queues a sample only for pinned aim
- confidence: sure

## Pointer source lookup skips a visible restored pin's pending sample
- where: packages/loupe/src/model.ts:322 (createLoupeModel.sourceAt)
- scenario: On a surface without subscribeFrame, restore a pin with holdPin while the lens is hidden. Show the lens with the pin uncovered, then make sourceAt the next call, as an attached eyedropper does on pick. The point lookup runs but the loupe readout still has its old color, although holdPin promises to sample on the next call that finds the pin visible. A pinAt attempt on a different, covered point skips the sample too. setFactor and pick settle the same pending sample through ended().
- evidence: read
- severity: low
- size: function
- cause: sourceAt uses the lifetime check without settling pending color
- confidence: sure

## A leader from a collapsed outline gets non-finite endpoints
- where: packages/loupe/src/reticle.ts:32 (rimReach)
- scenario: Use placeBand with maxWidth 0 while a host is collapsed, then use the resulting zero-width outline in leaderBetween with a second outline centered directly above it and a clear gap. The horizontal component divides 0 by 0, so the returned leader has a NaN endpoint. The leader should trim to the collapsed outline, or be suppressed.
- evidence: read
- severity: low
- size: line
- cause: zero direction divided by a zero half-extent
- confidence: sure

## Restoring a pin samples it while the lens still covers it
- where: packages/loupe/src/model.ts:306 (createLoupeModel.holdPin)
- scenario: Save a pin, move a stationary vector lens over the saved point, then restore the pin on a surface whose samplesUnder returns true. The restored pin is sampled immediately on an unframed surface, or on the next frame even if it stays covered. holdPin promises to restore the location now and defer sampling until the lens no longer covers it.
- evidence: read
- severity: low
- size: function
- cause: the ordinary aim sampling rule is also applied to an obscured restored pin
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
<!-- done: 5 findings, files read: 13 -->
