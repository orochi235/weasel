## An unresolved custom shader texture handle reuses the previous draw's sampler
- where: packages/renderer/src/draw/customShader.ts:55 (setUniform)
- scenario: Draw a shader with a registered red texture bound to its sampler, then draw the same program with an unresolved texture handle from a different document. The early return leaves the red texture bound, so the second draw shows the first document's image. It should use the backend's unset texture or skip the draw.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: stale sampler binding on registry miss
- confidence: sure

## Narrow linear gradients change midpoint when they fall back to a dedicated draw
- where: packages/renderer/src/draw/gradient.ts:93 (linearRampUV)
- scenario: A local black-to-white gradient of length 0.00005 is visible at high zoom. At its endpoint the batched path samples ramp position 1, but the dedicated gradient shader used for a stencilled fill samples 0.5 because it floors the length divisor at 0.0001. The same paint should land at the same ramp position in both draws.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: missing length floor in batched mapping
- confidence: sure

## Isolating a group can move its children vertically on a fractional-DPR canvas
- where: packages/renderer/src/draw/groupEffects.ts:89 (drawGroupWithEffects)
- scenario: A 101 × 500 CSS canvas at DPR 1.25 has a 126 × 625 drawing buffer. A child at CSS y=450 lands at device y=562.5 in an ordinary draw, but at about y=561.39 if its group is given isolate: true. Bounds use the same incorrect y scale, so a group can also lose pixels at the intended edge. Isolation should preserve the parent pass's device mapping.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/effects.ts, packages/renderer/src/retain/contentBounds.ts
- size: design
- cause: horizontal scale reused for the vertical axis
- confidence: sure

## Clearing composite operators cut off the blur input beyond the drawing edge
- where: packages/renderer/src/draw/groupEffects.ts:45 (effectsWindow)
- scenario: Draw a rectangle just outside the left edge, with a blur large enough to reach into the canvas. Adding composite: 'copy' changes the effects window to exactly the canvas, so the rectangle is clipped before the blur and produces no glow. The composite must cover the canvas, and the effect still needs its off-canvas input.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: destination coverage used as effect input extent
- confidence: sure

## An effects window can silently lose its right or bottom edge at the texture limit
- where: packages/renderer/src/draw/groupEffects.ts:52 (effectsWindow)
- scenario: On a supported canvas as wide as the maximum texture side, blur an opaque full-width rectangle. The requested window starts before x=0 to read the blur halo. Capping its width while retaining that negative origin leaves part of the right edge outside the composite altogether, even where the rectangle should remain visible.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: window side clamped without preserving its visible coverage
- confidence: sure

## Effect compositing can make a child visible after its pick ID has already been discarded
- where: packages/renderer/src/draw/groupEffects.ts:127 (drawGroupWithEffects)
- scenario: Render IDs with minAlpha 0.5 for an isolated group with no pick ID of its own, an alpha-doubling color matrix, and a single child with pickId 7 drawing at alpha 0.4. The child fails the inner pass's 0.5 threshold, then lands at alpha about 0.8. The composite has no child ID to use and returns 0 where the child's visible fragment should claim 7.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idComposite.ts
- size: design
- cause: final alpha threshold applied to intermediate pixels
- confidence: sure

## An erasing group can become the picked object in the hole it erased
- where: packages/renderer/src/draw/groupEffects.ts:163 (drawGroupWithEffects)
- scenario: Render an opaque rectangle with ID 1, then an opaque overlapping rectangle in a destination-out group with ID 2. The group's color composite contributes no source color and erases the backdrop, but the ID pass sees opaque source alpha and writes 2. The eraser has no painted fragment there to claim the point.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idComposite.ts, packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts
- size: design
- cause: ID composite ignores the color blend operator
- confidence: sure

## ID-only rendering retains a GPU target for every size it visits
- where: packages/renderer/src/draw/idRender.ts:64 (drawIdFrame)
- scenario: Repeatedly resize a renderer and call renderIdsAsync without calling render, even for a one-pixel query. Each distinct size gets a full-size color, ID, and stencil target. The ID path returns targets to the pool but never runs its reclamation step, which is only in render, so all the sizes remain allocated until disposal. Repeated failed offscreen ID draws can also strand targets out on loan.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts
- size: line
- cause: effect target pool is reclaimed only on color frames
- confidence: sure

## A point pick can read the adjacent pixel on a fractionally scaled canvas
- where: packages/renderer/src/draw/idRender.ts:30 (idReadRect)
- scenario: A 101 CSS pixel wide canvas at DPR 1.25 has 126 backing pixels. At CSS x=100, the draw viewport maps to backing x=124.752…, but a zero-width ID query floors 100 × 1.25 to pixel 125. Adjacent painted pixels can therefore return the wrong ID. Picking should map through the same rounded viewport dimensions as rendering.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts
- size: function
- cause: nominal DPR used in place of the actual viewport scale
- confidence: sure

## A point query can cull a shape that covers its selected device pixel
- where: packages/renderer/src/draw/idRender.ts:63 (drawIdFrame)
- scenario: At DPR 0.25, a point query at CSS (3.9, 3.9) reads device pixel (0, 0), whose center is CSS (2, 2). A filled rect from (1.8, 1.8) to (2.2, 2.2) covers that center in a full ID render. The point query culls it because the raw CSS point plus one CSS pixel of slack starts at 2.9. Culling should cover the entire snapped read rectangle.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: culling uses unsnapped query bounds
- confidence: sure

## Isolating a group makes an explicitly unpickable child claim the group's ID
- where: packages/renderer/src/draw/idComposite.ts:54 (ID_COMPOSITE_FRAG)
- scenario: Draw a group with pickId 7 and isolate: true, whose only child is a group with pickId 0 painting an opaque rectangle. The child deliberately writes no ID. With no effect extending the group's paint, the composite still treats the missing child ID as permission to use 7, covering an existing ID below. The child's explicit zero should leave the prior ID available just as it does without isolation.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/groupEffects.ts, packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts
- size: design
- cause: fallback conflates unpickable child coverage with new effect coverage
- confidence: sure

## Files read

packages/renderer/src/draw/customShader.ts
packages/renderer/src/draw/drawContext.ts
packages/renderer/src/draw/drawTriangles.ts
packages/renderer/src/draw/effects.ts
packages/renderer/src/draw/flattenTolerance.ts
packages/renderer/src/draw/flushBatch.ts
packages/renderer/src/draw/foldColor.ts
packages/renderer/src/draw/gradient.ts
packages/renderer/src/draw/groupEffects.ts
packages/renderer/src/draw/idComposite.ts
packages/renderer/src/draw/idFrame.ts
packages/renderer/src/draw/idRender.ts

<!-- done: 11 findings, files read: 12 -->
