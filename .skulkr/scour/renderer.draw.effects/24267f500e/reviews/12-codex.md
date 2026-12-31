## An isolated group's children can lose their IDs when an effect raises opacity
- where: packages/renderer/src/draw/groupEffects.ts:158 (drawGroupWithEffects)
- scenario: Render IDs with minAlpha 0.5 for an effect group with pickId 10 containing a child with pickId 20 and a red fill at alpha 0.25. Use a pointwise effect that sets any nonempty source pixel to opaque red. The child fails the ID threshold before the effect, so the now-opaque pixel gets ID 10 from the group fallback. The pixel still lies over the child and should get ID 20. The fallback is intended for pixels the effect paints beyond the children.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idFrame.ts, packages/renderer/src/draw/idComposite.ts
- size: design
- cause: child identity discarded before the final effect alpha is available
- confidence: sure

## Nested isolated color matrices can discard a visible child's ID
- where: packages/renderer/src/draw/idFrame.ts:29 (composeMapping)
- scenario: Put an opaque red leaf with pickId 20 in two isolated groups with no group IDs. Have the inner matrix double red and the outer matrix set alpha to 1 minus half of red. At minAlpha 0.4 the rendered pixel has alpha 0.5 because the inner composite clamps red to 1. The combined matrix used by the ID draw predicts alpha 0 from red 2 and discards 20. The inner ID composite also uses the combined matrix, so the visible pixel reaches the root without its ID.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idComposite.ts, packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts
- size: design
- cause: affine matrix composition drops the clamp between isolated passes
- confidence: sure

## Source-over effect pixels can receive the group ID under a different alpha than the color composite
- where: packages/renderer/src/draw/idComposite.ts:56 (compositeIds)
- scenario: An outer isolated group maps alpha to alpha minus 0.5, and its inner isolated group applies alpha 0.5 and has a pickId. At an effect-generated pixel with input alpha 0.8 and no child ID, the inner source-over composite lands alpha 0.4. The outer matrix makes that pixel transparent. The inner ID shader instead subtracts 0.5 before applying the inner opacity. With minAlpha 0.1 this incorrectly records a group claim in the inner buffer. If a later untagged opaque sibling in the outer surface then fills that pixel, the final composite reads the stale inner claim and returns its ID. The untagged sibling should leave the root ID alone.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/idFrame.ts, packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts
- size: design
- cause: nested opacity is moved past the enclosing alpha matrix
- confidence: likely

## An unavailable effect can cut off a working blur's source at the canvas edge
- where: packages/renderer/src/draw/groupEffects.ts:47 (effectsWindow)
- scenario: On WebGL, put a rectangle just left of the drawing buffer in a group with a GLSL blur with reach 8 and a WGSL-only effect with unspecified reach. The renderer skips the WGSL-only pass, but its unspecified reach still makes effectsWindow choose the drawing buffer itself. The blur gets no offscreen rectangle to sample, so its visible edge disappears. With only the supported blur present the rectangle is captured and the blurred edge appears.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw.ts
- size: function
- cause: bounds use the declared pass list while drawing uses the available pass list
- confidence: sure

## A refused WebGPU effect replaces the group's color with a cleared texture
- where: packages/renderer/src/draw/groupEffects.ts:184 (drawGroupWithEffects)
- scenario: Register a WGSL effect whose module is reflected and installed but fails compilation, such as a correctly shaped effect function referring to an undeclared name in its body. Once WebGPU has reported the failure, ensureProgram still returns the installed program, and WebGPUDevice.draw returns false for it. The effect loop has already made the cleared destination current and releases the previous pass result. Even a visible opaque group disappears. A pass that cannot draw should preserve its input, as a missing or unsupported pass does.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/effects.ts, packages/renderer/src/draw/drawTriangles.ts
- size: function
- cause: effect output is committed before the backend issues a draw
- confidence: sure

## Texture handles silently bypass the shader uniform type check
- where: packages/renderer/src/draw/customShader.ts:55 (setUniform)
- scenario: In development, draw a custom shader declaring an active float uniform u_strength, then accidentally use that key for a registered TextureHandle. The map type accepts the handle. setUniform uploads the texture and the backend ignores the binding because u_strength is numeric, leaving its previous value in the shader. The documented development error for an incompatible uniform type never fires.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: function
- cause: texture writes bypass validation against the uniform declaration
- confidence: sure

## Files read

packages/renderer/src/draw/customShader.ts
packages/renderer/src/draw/drawContext.ts
packages/renderer/src/draw/drawTriangles.ts
packages/renderer/src/draw/effects.ts
packages/renderer/src/draw/flattenTolerance.ts
packages/renderer/src/draw/flushBatch.ts
packages/renderer/src/draw/foldColor.ts
packages/renderer/src/draw/glyphArea.ts
packages/renderer/src/draw/gradient.ts
packages/renderer/src/draw/groupEffects.ts
packages/renderer/src/draw/idComposite.ts
packages/renderer/src/draw/idFrame.ts
packages/renderer/src/draw/idRender.ts

<!-- done: 6 findings, files read: 13 -->
