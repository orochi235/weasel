## The draw-state scratch object keeps a disposed WebGL canvas reachable
- where: packages/renderer/src/draw/drawTriangles.ts:39 (drawTriangles)
- scenario: Render a canvas once, dispose its renderer, then remove the canvas from the DOM and drop the application's references. The module-scoped STATE still holds the last GlProgram, whose host is the WebGLDevice holding the canvas's context. The last canvas and context stay reachable until a draw replaces STATE.program. Disposed devices should be collectible without a subsequent draw.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: module-scoped scratch retains the program after use
- confidence: sure

## A rejected WebGPU effect can blank its group's content on every frame
- where: packages/renderer/src/draw/groupEffects.ts:105 (hasRunnableEffect)
- scenario: Register a WGSL effect whose effect function returns a value of the wrong WGSL type, with a valid entry point and bindings. After WebGPU reports the compile error, the program remains in the registry and still qualifies as runnable. The renderer clears the effect output target, the backend declines the draw, and that cleared target becomes the source for the composite. WebGL skips rejected programs during lookup, and the offscreen fallback contract says children should draw through when no effect runs.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/effects.ts, packages/renderer/src/draw/drawTriangles.ts, packages/renderer/src/shaders/CustomPrograms.ts
- size: design
- cause: program lookup and pass advancement ignore backend refusal
- confidence: sure

## A destination-clearing composite changes an enclosed vignette's coordinate system
- where: packages/renderer/src/draw/groupEffects.ts:60 (effectsWindow)
- scenario: Put a copy-composited group containing an opaque shape crossing the canvas's left edge and a vignette inside a blur group. The outer blur's target includes a strip left of the canvas. The copy group's effect runs over the union of the canvas and the outer window, so the vignette's UV center and falloff shift. An effect with no declared reach should see the drawing buffer's extent. The copy operator still needs to clear the rest of the parent window.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: effect input extent and composite coverage share one rectangle
- confidence: sure

## Nested isolation can drop a child's ID even when the final pixel meets minAlpha
- where: packages/renderer/src/draw/idFrame.ts:29 (composeMapping)
- scenario: Put an opaque red child tagged with ID 7 in an untagged isolated group at opacity 0.25. Put that group in an untagged isolated group whose matrix uses red as output alpha. At minAlpha 0.5 the color composites produce an opaque pixel, since the outer composite recovers straight red from the faded inner result and derives alpha 1 from it. ID propagation multiplies the two opacities separately and tests 0.25, so it discards ID 7 before compositing. The final visible child should retain its ID.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idComposite.ts, packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts
- size: design
- cause: composing matrices and opacities independently loses the order of opacity, alpha remapping and clamping
- confidence: sure

## An eraser in an isolated group can clear picking IDs outside that group
- where: packages/renderer/src/draw/idComposite.ts:137 (ID_COMPOSITE_FRAG)
- scenario: Draw an opaque tagged rectangle, then draw an untagged isolated group over it. Inside the isolated group, draw an untagged destination-out rectangle into the initially empty buffer, then paint an opaque untagged rectangle at the same position. The eraser writes an opaque zero ID even though its local backdrop was transparent. The later untagged paint leaves that marker in place. The outer source-over composite copies it and clears the underlying tagged rectangle's ID, although untagged paint should leave IDs beneath it alone and the eraser was isolated from that backdrop.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts
- size: design
- cause: local operator-clear marker escapes through the source-over composite
- confidence: sure

## A top-level shader ignores the frame view supplied to render
- where: packages/renderer/src/draw/customShader.ts:269 (drawShader)
- scenario: Call `renderer.render([shader], mat3.translated(mat3.identity(), 100, 0))` with a shader whose screen-space bounds cover the canvas and whose fragment reads the documented world-to-screen `u_view` or the `v_world` varying. The shader receives the identity group transform. Its world pattern stays put when the supplied view pans, while world-unit gradients follow that view. A shader's documented world coordinates should follow the frame view even when its screen-space quad needs no command transform.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: treating the command's accumulated transform as its world view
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
