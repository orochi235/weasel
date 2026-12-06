## An unresolved texture handle can sample the previous command's texture
- where: packages/renderer/src/draw/customShader.ts:56 (setUniform)
- scenario: Draw a shader with a registered handle for its sampler, then draw the same program with a handle whose registration has been released. The missing-handle path returns without updating the sampler and drawShader still draws, allowing the second command to show the first command's texture. The draw should clear the binding or skip the command when it cannot resolve the requested texture.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unresolved texture leaves the previous sampler binding live
- confidence: sure

## Oversized effect windows silently cut off visible content
- where: packages/renderer/src/draw/groupEffects.ts:52 (effectsWindow)
- scenario: Isolate a group covering a drawing buffer near the device's maximum texture width, with a finite-reach blur and content crossing the left edge. The useful rect starts at a negative x and extends to the right edge. When that rect exceeds maxSide, the code keeps its negative origin and truncates its width, omitting visible pixels at the right edge. The effect should cover the whole visible output, including where its source footprint exceeds a single target.
- evidence: read
- severity: low
- fix:
- size: design
- cause: one-sided truncation of a required source and output window
- confidence: sure

## A full-coverage composite can leave stale pixels inside an enclosing offscreen window
- where: packages/renderer/src/draw/groupEffects.ts:44 (effectsWindow)
- scenario: Nest a copy-composited group with an effect of unspecified reach inside a blur group whose offscreen window extends beyond the drawing buffer. Pixels outside the drawing buffer already painted by an earlier sibling in the enclosing buffer survive the copy, because the unspecified-reach branch returns only the drawing buffer. The copy needs to update the entire enclosing window so the outer blur samples the cleared pixels.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unknown effect reach takes priority over full-window compositing
- confidence: sure

## Picking reports the source group of a destination-out eraser
- where: packages/renderer/src/draw/groupEffects.ts:163 (drawGroupWithEffects)
- scenario: Paint an opaque pickable rectangle, then erase part of it with an opaque destination-out group carrying a different pickId. The color pass clears that area, but the ID pass applies source-over attribution to the eraser and reports its ID at the now-transparent pixel. Picking should report no ID where the operator erased all coverage.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idComposite.ts, packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts
- size: design
- cause: ID compositing ignores the color composite operator
- confidence: sure

## Short linear gradients use different ramp positions in batched and stencil draws
- where: packages/renderer/src/draw/gradient.ts:93 (linearRampUV)
- scenario: Use a local linear gradient with endpoints 0.00005 units apart and scale the group so the interval spans many screen pixels. At the second endpoint the batched path samples the end of the ramp, while an equivalent fill using gradFill's stencil path samples its midpoint. GradFill floors its projection divisor at 0.0001, and the batched calculation uses the unfloored length for both normalization and division. Changing the draw path should preserve the gradient.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/gradFill.ts, packages/renderer/src/draw/paintBind.ts
- size: function
- cause: inconsistent minimum linear-gradient length
- confidence: sure

## A failed effect draw can strand a GPU target on every picking retry
- where: packages/renderer/src/draw/groupEffects.ts:107 (drawGroupWithEffects)
- scenario: A picking-only caller retries renderIds with an effect whose active uniform receives a dev-invalid array length. The throw happens after both the group's target and the effect pass target have been borrowed. drawIdFrame releases only the root target, and pool reclamation happens in render(), so each picking retry allocates more offscreen GPU targets until a normal render or disposal. The borrowed group targets should return to the pool even on a failed draw.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: offscreen target release is confined to the success path
- confidence: sure

## An isolated group's alpha boost can discard a qualifying child's pick ID
- where: packages/renderer/src/draw/idComposite.ts:49 (ID_COMPOSITE_FRAG)
- scenario: Pick with minAlpha 0.5 inside a group with pickId 7 and a child group with pickId 8. Draw the child at alpha 0.4 and give the isolated parent a color matrix with alpha scale 2. The child writes no ID in the intermediate frame, but the composite paints it at alpha 0.8 and claims the parent ID. The visible child should keep ID 8 when its final alpha qualifies.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/groupEffects.ts, packages/renderer/src/draw/idFrame.ts, packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts
- size: design
- cause: final coverage threshold applied before the group's alpha mapping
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

<!-- done: 7 findings, files read: 12 -->
