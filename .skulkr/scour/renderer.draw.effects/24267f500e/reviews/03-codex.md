## An unregistered texture handle reuses the preceding draw's sampler
- where: packages/renderer/src/draw/customShader.ts:55 (setUniform)
- scenario: Draw two quads with the same program and sampler, giving the first a live handle B and the second a different handle A that has been unregistered. The second command warns in development and draws with B. The unregisterTexture contract says the second quad draws nothing.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/customShader.ts
- size: line
- cause: early return leaves the program's sampler binding live
- confidence: sure

## A destination-out group writes the eraser's pick id over the pixels it removes
- where: packages/renderer/src/draw/groupEffects.ts:161 (drawGroupWithEffects)
- scenario: Draw opaque id 1, then draw an overlapping opaque id 2 group with composite 'destination-out'. The color composite erases the overlap, but the following id composite uses source-over and writes id 2 there. Picking a fully erased pixel should return zero.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/groupEffects.ts, packages/renderer/src/draw/idComposite.ts, packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts
- size: design
- cause: id composite ignores the color composite operator and destination coverage
- confidence: sure

## An unbounded effect prevents copy from clearing the whole parent window
- where: packages/renderer/src/draw/groupEffects.ts:44 (effectsWindow)
- scenario: Nest a group with composite 'copy' and an effect with undeclared reach inside a blur group whose offscreen window extends past the drawing buffer. Paint a sibling before the copy in the part of that window outside the drawing buffer. The copy composites only over the drawing-buffer rect and leaves the sibling there, so the outer blur can bleed pixels the copy should have cleared.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/groupEffects.ts
- size: function
- cause: unbounded effect extent takes precedence over destructive composite coverage
- confidence: sure

## Shader quads ignore their group's opacity and color matrix
- where: packages/renderer/src/draw/customShader.ts:186 (drawShader)
- scenario: Put a shader quad that outputs opaque red into a regular group with alpha 0, then draw the same group with isolate enabled. The regular group draws opaque red and claims its pick id, while the isolated group draws nothing. Group opacity and color mapping are documented to apply to the children.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/customShader.ts, packages/renderer/src/shaders, packages/renderer/src/gpu/webgpu/wgsl/customPrelude.ts
- size: design
- cause: custom shader output bypasses group color and opacity processing
- confidence: sure

## Short linear gradients change ramp length when batching changes
- where: packages/renderer/src/draw/gradient.ts:93 (linearRampUV)
- scenario: Give a local linear gradient endpoints 0.00005 units apart and zoom in until the ramp spans many pixels. At the endpoint the batch samples the last stop, while the dedicated gradient shader samples halfway because it floors the length used as the denominator at 0.0001. The same paint should sample the same ramp coordinate on both paths.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/gradient.ts
- size: line
- cause: the batched linear formula omits the shader's denominator floor
- confidence: sure

## Isolation changes vertical placement when the backing store rounds the axes differently
- where: packages/renderer/src/draw/groupEffects.ts:119 (drawGroupWithEffects)
- scenario: Draw into a 101 by 100 CSS pixel renderer at DPR 1.25. The canvas viewport is 126 by 125 device pixels. Adding isolate to a group changes its vertical scale from 125/100 to 126/101, moving the group's edges relative to identical siblings drawn directly.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/groupEffects.ts, packages/renderer/src/draw/effects.ts, packages/renderer/src/retain/contentBounds.ts
- size: function
- cause: offscreen projection and bounds use the horizontal backing-store scale on both axes
- confidence: sure

## A wide blurred group loses visible pixels when its effects window hits the texture limit
- where: packages/renderer/src/draw/groupEffects.ts:52 (effectsWindow)
- scenario: On a device with a 4096 texture limit, blur a group spanning a 4096-wide drawing buffer and extending beyond both horizontal edges. Its needed window starts at a negative x and reaches beyond 4096. The width is truncated to 4096 while that negative origin stays, leaving a blank strip at the right of the actual drawing.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/groupEffects.ts
- size: design
- cause: window size capped without preserving coverage of the parent
- confidence: sure

## A source-in group fails to blur in pixels from beyond the drawing buffer
- where: packages/renderer/src/draw/groupEffects.ts:45 (effectsWindow)
- scenario: Put an opaque backdrop on the canvas and draw a source-in group whose blur reaches onto the canvas from a solid rectangle just outside the left edge. The source-in branch returns exactly the parent window, dropping the rectangle before the blur. The edge stays empty where the ordinary effects path would draw the blur onto the backdrop.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/groupEffects.ts
- size: function
- cause: destructive composite bounds are reused as the effect input bounds
- confidence: sure

## A color effect can make a child visible after its id was discarded
- where: packages/renderer/src/draw/groupEffects.ts:125 (drawGroupWithEffects)
- scenario: Draw an untagged isolated group containing an id 7 shape with alpha 0.25, set the group's matrix to multiply alpha by four, and pick with minAlpha 0.5. The child fails the threshold in the offscreen pass. The final opaque pixel passes the composite threshold, but the child id has already been lost and the composite has no group id to substitute.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/groupEffects.ts, packages/renderer/src/draw/idComposite.ts
- size: design
- cause: pick threshold applied before effect and group alpha mapping
- confidence: sure

## A point pick can read the adjacent pixel at fractional backing-store sizes
- where: packages/renderer/src/draw/idRender.ts:30 (idReadRect)
- scenario: At DPR 1.25 with a CSS width of 101, pick at CSS x=100.01. A full frame maps that coordinate to floor(100.01 × 126/101) = 124, but the point read uses floor(100.01 × 1.25) = 125. Adjacent pixels can carry different ids, so the point read and the full-frame read disagree.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idRender.ts, packages/renderer/src/WeaselRenderer.ts
- size: function
- cause: read rectangle uses nominal DPR instead of the actual projection scale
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

<!-- done: 10 findings, files read: 12 -->
