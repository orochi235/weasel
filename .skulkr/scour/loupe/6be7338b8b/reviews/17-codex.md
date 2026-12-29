## A loupe opened in Glass mode never schedules its initial color read
- where: packages/loupe/src/model.ts:247 (createLoupeModel)
- scenario: Open a visible Glass lens with a surface that can sample under it and supplies subscribeFrame. The aim immediately resolves to the lens center, but landing frames leaves color null because only an initial pinned aim is marked for sampling. Calling setAimMode('glass') on an existing model does schedule the read. A lens opened directly in Glass should read its center on the first landed frame.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: initial sampling only handles pinned aim
- confidence: sure

## Async compositing can read different layers at different points
- where: packages/loupe/src/sampler.ts:102 (createSampler)
- scenario: Keep one mutable pointer point, start rgba(point) at (20, 30) with a translucent asynchronous top source, and update point to (60, 30) on the next pointer move. The top source can have already started reading (20, 30), but after it resolves the bottom source receives (60, 30). The result should composite the layers at the point supplied when the read began.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: async continuation retains caller's mutable coordinates
- confidence: sure

## Canvas source documentation gives conflicting instructions for retaining a sampler
- where: packages/loupe/src/canvasSource.ts:70 (CanvasSource.retain)
- scenario: Use canvasPixelSource as the only reader of a captured WebGL source. The retain comment says canvasPixelSource itself holds the source, but the returned adapter only calls frame and pixel, so capture keeps skipping the copy and the sampler always returns null. The interface should clearly assign the retain and release to the adapter's caller, as the adapter's own comment does.
- evidence: read
- severity: low
- fix:
- size: line
- cause: contradictory retention contract
- confidence: sure

## A surface sample can overwrite a newer aim's color
- where: packages/loupe/src/model.ts:213 (createAimColor.sample)
- scenario: On a synchronous surface, let the first sample at x=10 synchronously deliver a pending pointer update by calling aimAt at x=20, then return the color of x=10. The nested sample publishes the color of x=20 first. The original sample then overwrites it with the color of x=10, leaving aim and color out of sync. The newest aim's sample should win. The eyedropper already guards the equivalent reentrant sampler sequence.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: aim color commits across a reentrant sample without checking freshness
- confidence: sure

## A restored pin can stay unsampled during source lookups
- where: packages/loupe/src/model.ts:322 (createLoupeModel.sourceAt)
- scenario: Restore a pin with holdPin while a synchronous lens is hidden. Reveal the lens, then use it for eyedropper picks, which call sourceAt rather than pick on the model. sourceAt maps the picks but never settles the owed pin color, so the loupe readout can keep its previous color indefinitely. The holdPin contract promises to take that sample on the next call that finds the pin visible and sampleable.
- evidence: read
- severity: low
- fix:
- size: function
- cause: source lookup bypasses pending synchronous sampling
- confidence: sure

## A zero-height lens produces a leader endpoint with NaN coordinates
- where: packages/loupe/src/reticle.ts:33 (rimReach)
- scenario: Feed a zero-height band placement from placeBand, which can occur when its host height temporarily collapses to zero, into leaderBetween as a 100-by-0 square outline. Put a disjoint reticle horizontally beside it with the same center y. rimReach divides the zero y component by the zero half-height. leaderBetween then emits NaN coordinates instead of a segment clipped to the collapsed outline or no segment.
- evidence: read
- severity: low
- fix:
- size: function
- cause: zero direction component divided by a collapsed dimension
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
