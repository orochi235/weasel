## Whole-array writes can pass the wrong typed-array class to WebGL
- where: packages/renderer/src/draw/customShader.ts:128 (setUniformArray)
- scenario: Use a Uint32Array of two values for a custom uniform declared as float[2]. Both types are accepted by the command API and the shape check passes. The WebGL path passes the Uint32Array straight to uniform1fv, whose typed-array overload requires Float32Array. WebGPU writes the numbers into float slots. The renderer should either convert to the declared type or reject the mismatch consistently.
- evidence: read
- severity: low
- fix:
- size: function
- cause: component count is checked without normalizing the array to the declared scalar type
- confidence: sure

## Effects and isolation misplace pixels when the drawing has different X and Y backing scales
- where: packages/renderer/src/draw/groupEffects.ts:105 (drawGroupWithEffects)
- scenario: Render at 100×21 CSS pixels with DPR 1.25 and a 125×26 device buffer. An isolated rectangle's children are projected and bounded using 125/100 on both axes, so their vertical position and size differ from the same rectangle drawn directly at 26/21. The discrepancy increases with independent CSS and target dimensions and affects isolated picking as well. The offscreen pass should use the same per-axis CSS-to-device mapping as the parent.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/effects.ts, packages/renderer/src/retain/contentBounds.ts
- size: design
- cause: one horizontal ratio controls both axes
- confidence: sure

## A destination-out group writes its id over the pixels it erases
- where: packages/renderer/src/draw/groupEffects.ts:192 (drawGroupWithEffects)
- scenario: Paint an opaque rectangle with pickId 1, then an overlapping opaque group with pickId 2 and composite 'destination-out'. The color composite leaves a transparent hole. The next draw applies ordinary id source-over using the eraser's alpha, so renderIds returns 2 in the hole. The id buffer should report no painted content in the hole and preserve id 1 where the eraser did not reach.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idComposite.ts, packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts
- size: design
- cause: id composite ignores the Porter-Duff factors and destination coverage
- confidence: sure

## An isolated group can replace a visible child's id with its own after boosting alpha
- where: packages/renderer/src/draw/idComposite.ts:50 (ID_COMPOSITE_FRAG)
- scenario: In an id frame with minAlpha 0.5, draw a child with pickId 2 and alpha 0.4 inside an isolated group with pickId 1 and a color matrix doubling alpha. The color composite lands at about 0.8 alpha, but the child's id was rejected at 0.4 in the offscreen draw. The composite therefore picks id 1 where the visible child should take precedence. Without a group id it leaves the previous id instead.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/groupEffects.ts, packages/renderer/src/draw/idFrame.ts, packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts
- size: design
- cause: child ids are thresholded before the final group color mapping
- confidence: sure

## Effect halos can clip visible content at the GPU texture size limit
- where: packages/renderer/src/draw/groupEffects.ts:68 (effectsWindow)
- scenario: On a device with a 4096-pixel texture limit, blur a solid group spanning the full width of a 4096-pixel drawing buffer and extending 16 pixels past both sides. The proposed rect starts left of zero to capture the halo. The width is capped at 4096 while the negative origin stays fixed, so the composite stops before the last visible columns and leaves them undrawn. The group's surface must cover the visible output before using spare capacity for an offscreen halo.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: texture size clamping keeps the halo origin and drops the far edge
- confidence: sure

## An isolated group's alpha bias paints the arbitrary allocation padding
- where: packages/renderer/src/draw/groupEffects.ts:48 (effectsWindow)
- scenario: Isolate a small rectangle in the middle of a large canvas, with a color matrix adding 0.5 to alpha and a nonzero red bias. The composite shader maps cleared texels to visible red, but the rect supplied to it is the content bound rounded up to a 64-pixel step. This produces a red block whose hard edge depends on allocation padding. The visible result should be independent of allocation padding, with the composite's scope determined by the group and its clip.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintedBounds.ts
- size: function
- cause: window bounds assume the composite maps transparent pixels to transparent
- confidence: sure

## The paint-to-device matrix reports the horizontal scale for vertical pixels
- where: packages/renderer/src/draw/gradient.ts:193 (spaceToDevice)
- scenario: A registered paint binds in screen units on a drawing 100×21 CSS pixels with DPR 1.25. The device rect is 125×26, so screen y=21 maps to device y=26. The supplied matrix maps it to 26.25. Paints using this matrix to snap to device pixels or size a texture bake receive the wrong Y coordinate or density.
- evidence: read
- severity: low
- fix:
- size: line
- cause: both axes use deviceWidth divided by widthCss
- confidence: sure

## Folding group alpha into a solid can bypass the shader's paint-alpha clamp
- where: packages/renderer/src/draw/foldColor.ts:55 (foldColorInto)
- scenario: Draw a solid with authored opacity 1.5, such as an animated opacity that overshot 1, inside a group at alpha 0.5 with the identity color matrix. The batched draw gets alpha 0.75, but the standalone shader clamps the paint alpha to 1 before applying group alpha and gets 0.5. The two draw paths should agree.
- evidence: read
- severity: low
- fix:
- size: function
- cause: identity fast paths multiply by group alpha before clamping paint alpha
- confidence: sure

## A missing effect still changes how overlapping children fade
- where: packages/renderer/src/draw/groupEffects.ts:152 (drawGroupWithEffects)
- scenario: Give a group alpha 0.5, two overlapping opaque rectangles, and an effect program id that was never registered. The renderer skips the pass but composites the already isolated children at alpha 0.5, so the upper rectangle alone determines the overlap color. The documented straight-through fallback would fade each child independently, leaving the lower rectangle visible in the overlap and producing alpha 0.75 there.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw.ts
- size: function
- cause: effect availability is checked after the group enters isolation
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

<!-- done: 9 findings, files read: 12 -->
