## An effect can read pixels outside the group's own clip
- where: packages/renderer/src/DrawCommand.ts:59 (GroupDrawCommand.clip)
- scenario: Put a solid shape just outside a group's clip and give the group a blur that reaches inside the clip. The clip contract says the children paint only where the clip covers. In the effects path, drawGroup in draw.ts installs this clip on the parent, then drawGroupWithEffects restarts the clip stack for the children and tests the original clip only at composite time. The outside shape can therefore blur into the clipped region. The public clip field needs to describe that ordering.
- evidence: read
- severity: medium
- fix: packages/renderer/src/DrawCommand.ts
- size: line
- cause: clip contract omits the isolation boundary
- confidence: sure

## Canvas readback promises the last frame on contexts that discard it
- where: packages/renderer/src/WeaselRenderer.ts:283 (readPixels and readPixelsSync)
- scenario: Supply a caller-owned WebGL2 context created with { stencil: true }, render, and read pixels after the browser has presented the frame. preserveDrawingBuffer defaults to false for that context, so the WebGL readback can return transparent black. The backend warns for this exact sequence, but the public methods promise the last frame's pixels without specifying the context requirement.
- evidence: read
- severity: low
- fix: packages/renderer/src/WeaselRenderer.ts
- size: line
- cause: readback contract omits the preservation requirement
- confidence: sure

## Baking a tile can redirect the caller's canvas clear into an offscreen framebuffer
- where: packages/renderer/src/WeaselRenderer.ts:87 (constructor tile bake cleanup)
- scenario: Use the documented shared WebGL context path with setTarget({ origin: { x: 0, y: 0 }, clear: false }). After a canvas frame, call tiles.bake between frames, then clear color and stencil with the caller's gl before the next frame. The tile resolve leaves its destination bound to DRAW_FRAMEBUFFER, and the renderer's bake cleanup leaves that binding in place. The clear hits the baked tile and the next canvas frame loads the old pixels. The bake needs to restore the framebuffer bindings used before it.
- evidence: read
- severity: medium
- fix: packages/renderer/src/retain/bakeTile.ts, packages/renderer/src/gpu/webgl/WebGLDevice.ts
- size: function
- cause: offscreen bake cleanup omits framebuffer restoration
- confidence: sure

## Removing a target leaves the viewport at the renderer's configured size
- where: packages/renderer/src/WeaselRenderer.ts:156 (setTarget)
- scenario: On the shared-context configuration covered by WeaselRenderer.target.test.ts, an 820×400 drawing buffer hosts a 380×360 renderer. Calling setTarget(null) removes the scissor, but canvasPassFor still sets a 380×360 viewport. A caller following the promise of the whole buffer gets drawing confined to that smaller viewport. The API and renderer guide should say that the configured size still applies and null removes the target offset and scissor.
- evidence: read
- severity: low
- fix: docs/guide/content/reference/04-drawing/02-the-renderer.md
- size: line
- cause: target removal contract conflates viewport size and scissor
- confidence: sure

## A group without a pick id can erase ids under a non-source-over composite
- where: packages/renderer/src/DrawCommand.ts:146 (GroupDrawCommand.pickId)
- scenario: Draw a pickable path, then draw a group with composite: 'copy', no pickId, and a smaller rectangle. The field says a group with no inherited id leaves the underlying ids as they were. The id composite clears the prior ids where the copy operator leaves no destination contribution, including outside the rectangle. That matches the color composite clearing the prior drawing, so the pickId contract should qualify the promise it makes for untagged paint.
- evidence: read
- severity: low
- fix: packages/renderer/src/DrawCommand.ts
- size: line
- cause: pick id contract omits destination-clearing composites
- confidence: sure

## Files read

packages/renderer/src/DrawCommand.ts
packages/renderer/src/WeaselRenderer.ts
packages/renderer/src/batchBuffers.ts

<!-- done: 5 findings, files read: 3 -->
