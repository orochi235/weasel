## A synchronous initial frame arrives before an initially pinned aim can request sampling
- where: packages/loupe/src/model.ts:245 (createLoupeModel)
- scenario: A frame-backed surface immediately delivers its already-landed frame when subscribed, then sits idle until something changes. Creating the model pinned leaves color null because the initial settle runs before owe, and construction does not request a repaint. The origin pin should sample on that delivered frame or request another frame.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: initial sample is armed after frame subscription
- confidence: sure

## The readout can stay on an old color as a pinned or Glass aim moves
- where: packages/loupe/src/model.ts:222 (createAimColor.settle)
- scenario: Let a framed surface sample a pin over a red object, then pan the camera so the same content point moves off the visible surface. A new frame lands and pick at the aim returns null, but color remains red. Similarly, dragging a Glass lens center to different artwork can change what pick returns without updating color. The landed-frame hook only samples after a model method explicitly marks a sample owed, although the surface can change either aim without calling one.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: frame sampling ignores aim movement driven by the surface
- confidence: sure

## A restored pin can stay unsampled when the caller reads the color after revealing it
- where: packages/loupe/src/model.ts:270 (createLoupeModel color getter)
- scenario: On a surface without frame subscriptions, take a red sample, hide the lens, restore a pin on blue with holdPin, then reveal the lens and read color to draw its readout. The getter returns red even though holdPin promises the owed sample on the next model call that finds the pin visible. Reading color never settles it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the color getter bypasses deferred sampling
- confidence: sure

## A zero-width band can give its leader a NaN endpoint
- where: packages/loupe/src/reticle.ts:32 (rimReach)
- scenario: Use placeBand to fit a vertical band with zero width, then join its outline to a lens centered directly above it with a visible gap. The unit direction has ux equal to zero. rimReach divides that zero by the outline's zero half-width, and leaderBetween returns NaN coordinates instead of meeting the top of the vertical outline.
- evidence: read
- severity: low
- fix:
- size: line
- cause: zero direction component divided by a zero extent
- confidence: sure

## A pending sampler read can combine different surface points
- where: packages/loupe/src/sampler.ts:95 (createSampler.rgba)
- scenario: A pointer consumer reuses a mutable LoupePoint. It requests a sample while an upper layer starts a translucent GPU readback for the current position, then updates the point on the next move. Once the upper read resolves, the sampler reads the lower layers at the new position and reports a color assembled from two different pixels. Each call should composite all layers at its original coordinates.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: asynchronous continuation retains the caller's mutable point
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
