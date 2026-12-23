## A warm-up drops a valid fallback result when an overlapping registration disappears
- where: packages/renderer/src/paintKinds.ts:222 (land)
- scenario: Start warming a lazy paint kind, temporarily register a direct draw kind under the same ID while its import is pending, then dispose the temporary kind as warm-up completes. The load result is discarded when the temporary registration is observed, and the warm-up resolves even if the temporary registration is disposed before the awaiting caller resumes. Its first draw starts another asynchronous load and is blank.
- evidence: read
- severity: low
- fix: packages/renderer/src/paintKinds.ts
- size: design
- cause: successful warm-up can rely on a transient competing registration
- confidence: likely

## Disposing an override publishes the restored kind before restoring its shaders
- where: packages/renderer/src/paintKinds.ts:92 (registerPaintDrawKind)
- scenario: Register two versions of a paint kind that declare different source under the same shader ID. A subscriber to paintDrawKindRegistry that redraws synchronously on disposal sees the base kind's bind callback while the program registry still contains the override shader. It renders the restored paint with the wrong shader and potentially the wrong uniform layout.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintKinds.ts
- size: function
- cause: synchronous draw-kind notification precedes shader restoration
- confidence: sure

## Releasing one shadowed registration forgets the shaders of another registration of the same object
- where: packages/renderer/src/paintKinds.ts:95 (registerPaintDrawKind)
- scenario: Register the same base kind object twice, then override it with another object of the same kind that declares a different source for shader P. Dispose one base registration while both are shadowed. The remaining base registration loses its PROGRAMS_HELD record. A second kind can now register the override's source for P. Disposing the override exposes the remaining base registration and throws while restoring P, leaving the base kind paired with the override shader. The second kind should have been rejected because a live registration still declared incompatible source.
- evidence: read
- severity: low
- fix: packages/renderer/src/paintKinds.ts
- size: design
- cause: shader ownership keyed by entry object while kind ownership is per registration
- confidence: sure

## Scratch growth can exceed the device limit after the requested region was clamped
- where: packages/renderer/src/paintScratch.ts:35 (PaintScratch.acquire)
- scenario: Construct a WebGPU renderer with a device requested at a texture dimension limit of 5000. A registered paint on atlas text covering 4500 device pixels fits within the limit and passes the clamp in renderPaintToScratch. PaintScratch rounds the width to 8192, which WebGPU rejects, so the text cannot sample a valid paint buffer.
- evidence: read
- severity: low
- fix: packages/renderer/src/paintScratch.ts
- size: function
- cause: power-of-two rounding after the device-limit clamp
- confidence: sure

## Retained bounds trust shader command bounds even when the command overrides the quad's bounds
- where: packages/renderer/src/paintedBounds.ts:79 (shaderBox)
- scenario: Draw a default-vertex shader with command bounds at (0, 0, 20, 20) and a type-correct `uniforms: { u_bounds: [100, 100, 40, 40] }`. drawShader writes the uniforms map after setting the command bounds, so the direct quad lands at (100, 100). Bounds-based retention allocates around (0, 0), cropping the quad. The API needs one authoritative bounds value for the draw and its bounds calculation.
- evidence: read
- severity: low
- fix: packages/renderer/src/paintedBounds.ts, packages/renderer/src/draw/customShader.ts
- size: design
- cause: bounds calculation ignores a later kit-uniform write
- confidence: sure

## A shader correcting only one fragment coordinate is treated as safe to retain
- where: packages/renderer/src/paintedBounds.ts:94 (glslRawFragPosition)
- scenario: A GLSL shader uses `gl_FragCoord.x - u_fragOrigin.x` for a horizontal pattern and raw `gl_FragCoord.y` for vertical stripes. Its use of the origin on x passes the token test for both axes. Moving the draw into a cropped retained surface changes the raw y coordinate and shifts the vertical stripes compared with drawing straight through. The WGSL token test has the same issue for `in.position` and `kit.fragOrigin`.
- evidence: read
- severity: low
- fix: packages/renderer/src/paintedBounds.ts
- size: design
- cause: token presence treated as correction of every position read
- confidence: sure

## Draw-kind types accept one-way conversions that always throw at registration
- where: packages/renderer/src/paintKinds.ts:77 (registerPaintDrawKind)
- scenario: A caller builds a PaintDrawKind with bind and toLocalUnits and omits toBoundsUnits. The object typechecks as an entry and as the result of a lazy loader, but registration always rejects it. Both directions are required together by the API and the declared type can enforce that contract.
- evidence: read
- severity: low
- fix: packages/renderer/src/paintKindTypes.ts
- size: design
- cause: independent optional fields encode a paired contract
- confidence: sure

## Files read

packages/renderer/src/paintKinds.ts
packages/renderer/src/paintResources.ts
packages/renderer/src/paintScratch.ts
packages/renderer/src/paintToLocalUnits.ts
packages/renderer/src/paintedBounds.ts
packages/renderer/src/patterns-builtin.ts
packages/renderer/src/patterns/commandPaint.ts
packages/renderer/src/patterns/imagePatternId.ts
packages/renderer/src/patterns/index.ts
packages/renderer/src/patterns/patterns-builtin.ts

<!-- done: 7 findings, files read: 10 -->
