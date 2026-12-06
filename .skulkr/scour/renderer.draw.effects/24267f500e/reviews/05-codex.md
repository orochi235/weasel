## An unregistered shader texture can sample a previous command's texture
- where: packages/renderer/src/draw/customShader.ts:55 (setUniform)
- scenario: Draw two quads with the same shader sampler, first with a registered red texture and then with a released or missing handle. The second write returns without clearing the sampler, so the second quad can still sample red from the first command. A missing handle should leave the sampler unbound.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: early return preserves sampler binding
- confidence: sure

## A group's final alpha cannot restore the ID of a child rejected offscreen
- where: packages/renderer/src/draw/groupEffects.ts:127 (drawGroupWithEffects)
- scenario: With minAlpha 0.5, put a child tagged 7 with alpha 0.3 inside an untagged isolated group whose color matrix doubles alpha. The child writes no ID into the intermediate target, and the composite has no child ID to return even though the visible alpha is 0.6. Picking should return 7.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idComposite.ts
- size: function
- cause: final pick threshold applied to intermediate alpha
- confidence: sure

## Destination-out erases color but leaves or adds a pick ID
- where: packages/renderer/src/draw/groupEffects.ts:163 (drawGroupWithEffects)
- scenario: Render an opaque tagged rectangle and then an overlapping opaque tagged group using destination-out. The color composite erases the overlap, but the ID pass uses source-over and claims the erased pixels for the eraser. The erased pixels should return no ID.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idComposite.ts, packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts
- size: design
- cause: ID composite ignores the Porter-Duff operator
- confidence: sure

## Explicit pickId 0 overwrites the ID beneath it
- where: packages/renderer/src/draw/idFrame.ts:24 (idDrawn)
- scenario: Draw an opaque rectangle tagged 7, then draw overlapping opaque chrome with pickId 0. The chrome enables ID writes and stores an opaque ID texel that decodes to 0, so picking loses 7. The documented zero ID claims nothing and should preserve 7. The isolated-group fallback also treats 0 as a claim.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idComposite.ts
- size: line
- cause: the no-claim test recognizes only the internal sentinel
- confidence: sure

## A group using copy drops blur input just outside its parent window
- where: packages/renderer/src/draw/groupEffects.ts:45 (effectsWindow)
- scenario: Place a narrow opaque strip immediately to the left of the canvas in a group with an 8-device-pixel blur and composite copy. The group target stops at the canvas edge, so the strip is clipped before the blur runs and contributes nothing to the first visible columns. The copy operation needs to cover the full destination, but the blur still needs its source pixels beyond the edge.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: destination coverage is used as the effect input window
- confidence: sure

## Isolated groups shift vertically when backing-store rounding differs by axis
- where: packages/renderer/src/draw/groupEffects.ts:89 (drawGroupWithEffects)
- scenario: At DPR 1.5, a 101×100 CSS pixel canvas is 152×150 device pixels. A horizontal edge at CSS y=99 goes to device y=148.5 in an ordinary group but about y=149 in an isolated group, because the offscreen projection uses 152/101 on both axes. Isolation should preserve the direct draw's pixel positions.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/effects.ts, packages/renderer/src/retain/contentBounds.ts
- size: function
- cause: one rounded device scale is used for both axes
- confidence: sure

## A point ID read can select the neighboring pixel after viewport rounding
- where: packages/renderer/src/draw/idRender.ts:30 (idReadRect)
- scenario: Render a 101 CSS pixel wide canvas at DPR 1.25, giving a 126-pixel viewport. A point read at CSS x=100 selects column 125 using the nominal DPR, while the projection maps x=100 to 124.75 in that viewport, in column 124. A visible ID boundary between those columns makes the point read return the neighboring ID.
- evidence: read
- severity: low
- fix: packages/renderer/src/WeaselRenderer.ts
- size: function
- cause: readback uses nominal DPR instead of the actual viewport scale
- confidence: sure

## Very short linear gradients change shape when they fall out of batching
- where: packages/renderer/src/draw/gradient.ts:93 (linearRampUV)
- scenario: Zoom into a local linear gradient from x=0 to x=0.00005. Halfway between its stops the batched fill samples ramp position 0.5. If the fill must draw on its own, the shader floors the same length to 0.0001 and samples 0.25. Changing the rendering path should preserve the gradient.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: the batch mapping omits the dedicated shader's length floor
- confidence: sure

## Capping an effect target can cut out visible pixels from one side
- where: packages/renderer/src/draw/groupEffects.ts:51 (effectsWindow)
- scenario: On a device with a 4096-pixel texture limit, blur a group spanning a 4096-pixel-wide canvas, with artwork reaching past the left edge within the blur radius. The computed window starts left of zero and spans more than 4096 pixels. Capping its width without moving or splitting it leaves the rightmost visible columns outside the target, so they receive no group output.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: the size cap keeps the padded origin without preserving visible coverage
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
