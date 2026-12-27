## Clipboard rejections bypass the refusal handler
- where: packages/loupe/src/actions.ts:122 (createLoupeCopyAction)
- scenario: A host passes a writer that resolves to true after navigator.clipboard.writeText. The browser denies clipboard access and rejects the promise. The action leaves an unhandled rejection and never offers the hex through refused. A synchronous writer throw likewise bypasses refused.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only fulfilled write results are handled
- confidence: sure

## The assembled pick action changes the receiver of dropping
- where: packages/loupe/src/actions.ts:237 (createLoupeActions)
- scenario: A class implements LoupeInputApi and dropping() reads this.dropMode. Passing the instance to createLoupeActions makes the enabled check call dropping on the wrapper passed to createLoupePickAction, so a click can fall through while dropMode is on. Forwarding through the instance preserves the enabled check.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbound method copied to another object
- confidence: sure

## Switching to Glass can leave the old aim's color on screen
- where: packages/loupe/src/model.ts:261 (setAimMode)
- scenario: On an unobstructed surface, aim at a red pixel, then switch to Glass with the lens centered on blue. The aim getter moves to blue and pick() reads blue, but color stays red. Even a subscribed frame does not sample it if the previous aim had already settled.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: aim-mode changes redraw without queuing a color sample
- confidence: sure

## Reading color does not settle a restored pin once it becomes visible
- where: packages/loupe/src/model.ts:239 (createLoupeModel)
- scenario: With no frame subscription, hide the lens, restore a pin over blue with holdPin(), then show the lens and read color. The getter keeps the previous color (or null) even though holdPin promises a sample on the next call that finds the lens visible. A later mutation such as setFactor is required to settle it. sourceAt also bypasses that settlement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: public read paths bypass deferred-pin settlement
- confidence: sure

## A frame's color callback can drop the next aim's pending sample
- where: packages/loupe/src/model.ts:210 (settle)
- scenario: With a frame-backed surface, aim at red. In the red onColorChange callback, aim at blue, for example to snap the aim when red is discovered. The nested aim queues a sample for the next frame. The outer settle clears that flag after the callback returns, so the blue frame lands with red still reported.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pending flag cleared after invoking a consumer callback
- confidence: sure

## A clean capture can inherit taint from an earlier unread capture
- where: packages/loupe/src/canvasSource.ts:216 (createCanvasSource)
- scenario: Retain a 2D canvas source and capture a frame containing a cross-origin image. Before the first pixel read, reset the original canvas by assigning its width to itself, draw clean content, and capture again at the same dimensions. The snapshot canvas remains tainted even though this picture is clean. The first pick returns null and marks the snapshot tainted, and on a draw-on-demand canvas repeated picks remain broken until another capture.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: same-sized snapshot reused before its origin cleanliness is known
- confidence: sure

## Mixed-shape leaders remain visible across overlapping corners
- where: packages/loupe/src/reticle.ts:82 (leaderBetween)
- scenario: Join the square from (-10,-10) to (10,10) to a circle of radius 4.5 centered at (14,11). The circle reaches the square's corner, but along the line between centers there is a gap. The overlap check treats the square as its inscribed circle, so the leader is drawn despite its contract to disappear on overlap.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mixed outline intersection substitutes an ellipse for the rectangle
- confidence: sure

## Outline overlap misses ordinary circle contact between sampled angles
- where: packages/loupe/src/reticle.ts:46 (ellipseReaches)
- scenario: Call outlinesOverlap with radius-10 circles centered at (0,0) and (12,16). Their centers are 20 px apart and they touch at (6,8), but neither 64-point rim samples that direction, so the contact is reported as disjoint. Slivers of actual overlap can also lie wholly between the sampled points.
- evidence: read
- severity: low
- fix:
- size: function
- cause: discrete rim sampling used for inclusive intersection
- confidence: sure

## Source-over stops before translucent layers finish contributing to RGB
- where: packages/loupe/src/sampler.ts:43 (compositeOver, createSampler)
- scenario: From top to bottom, composite gray [127,127,127,254], white [255,255,255,128], and opaque white. The first two layers round up to alpha 255 but still pass through enough white to change RGB. Both APIs skip the bottom pixel and report [127,127,127,255]. Full source-over reports [128,128,128,255].
- evidence: read
- severity: low
- fix:
- size: line
- cause: rounded alpha used as an early-out for straight RGB
- confidence: sure

## A loupe callback can make an older hover supersede a newer one
- where: packages/loupe/src/eyedropper.ts:71 (hover)
- scenario: The loupe's onColorChange handler reacts to a hover by moving the eyedropper to a snapped point with a nested hover. The nested hover starts sampling first. When the original call resumes, it reserves a newer token than the nested call and publishes the unsnapped color. A leave issued by the same callback is likewise undone by the outer hover.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hover token acquired after the loupe can call back
- confidence: sure

## Reading a removed loupe leaves its teardown pending
- where: packages/loupe/src/model.ts:237 (createLoupeModel)
- scenario: An on-demand host removes the lens and stops painting. Its inspector still reads model.aim and model.color. The getters never consult gone(), so the documented teardown on the next model call never happens, leaving the frame subscription and resources owned by onDispose in place.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: getters bypass the lifetime check
- confidence: sure

## An asynchronous read can composite layers that were absent when it started
- where: packages/loupe/src/sampler.ts:103 (createSampler)
- scenario: A viewer gives createSampler its mutable bottom-first list [A, B], where translucent B reads through WebGPU. While B is pending, the viewer replaces A with C in the list. The outstanding read composites B's result over newly inserted C, even though the request started with A underneath. Inserting at the bottom can also make the resumed loop skip an original layer.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the async continuation indexes the caller's live array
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
