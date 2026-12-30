## Whole WGSL modules lose the viewport offset when drawn into a retained tile
- where: packages/renderer/src/gpu/types.ts:126 (GpuPassDesc.viewport)
- scenario: Register a whole WGSL module with its own vertex entry point, as the renderer README permits, and draw it in a retained layer whose scratch target is smaller than the frame viewport. draw/retained.ts slides the frame viewport past the scratch edges so the tile receives one crop of the frame. wgpuFrame.ts clamps that viewport, but WebGPUDevice.draw only binds the compensating transform for modules declaring the kit's reserved NDC uniform. An ordinary whole module therefore maps clip space onto the clamped rectangle, stretching or repeating the full viewport's contents instead of drawing the requested crop.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuFrame.ts, packages/renderer/src/gpu/webgpu/wgpuProgram.ts, packages/renderer/src/gpu/webgpu/WebGPUDevice.ts, packages/renderer/README.md
- size: design
- cause: viewport equivalence depends on an undeclared shader contract
- confidence: sure

## A multisampled resolve consumes source pixels without saying so in the device contract
- where: packages/renderer/src/gpu/types.ts:375 (GpuDevice.resolve)
- scenario: Clear and draw a multisampled target once, then resolve its bottom-left rectangle into two single-sampled targets in succession. The documented copy operation says the source is undefined until cleared, which the caller did. WebGL invalidates the source color after the first resolve, so the second copy can be undefined. WebGPU's resolve stores the source and supports the second copy. The WebGL test explicitly checks invalidation after a resolve.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/glTargets.ts, packages/renderer/src/gpu/webgpu/wgpuTargets.ts
- size: design
- cause: copy contract omits source invalidation
- confidence: sure

## Boolean uniform writes are exposed as portable even though WGSL cannot declare a matching uniform
- where: packages/renderer/src/gpu/uniformTypes.ts:27 (uniformTypeAccepts)
- scenario: Bind the same enabled flag in both versions of a program with set('enabled', 'bool', [1]). A GLSL bool uniform accepts it. A WGSL uniform needs host-shareable storage, so its equivalent flag is an i32 or u32 read as a condition. The shared compatibility check rejects bool against both reflected types and the WebGPU write throws. The same mismatch applies to boolean vectors and their integer representations. The portable API needs to specify the accepted representation or model the distinction in its types.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/types.ts, packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: design
- cause: boolean compatibility models GLSL storage only
- confidence: sure

## Looking up sampler element zero authorizes writes to other slots through the bare name
- where: packages/renderer/src/gpu/samplerIndex.ts:19 (samplerLookedUp)
- scenario: On a two-element sampler whose two slots are active, call lookupUniforms(['u_layers[0]']) without automatic reflection. setTexture('u_layers[1]', tex) is ignored because slot 1 was left out. setTexture('u_layers', tex, 1) updates the same slot because authorization sees a bare name and accepts the slot-zero lookup before the effective index is known. Both spellings address slot 1 and should make the same authorization decision.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/GlProgram.ts, packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: function
- cause: lookup authorization ignores the effective slot
- confidence: sure

## A single-member WGSL wrapper around an array rejects a flat write of the array
- where: packages/renderer/src/gpu/uniformTypes.ts:55 (checkUniformType)
- scenario: Adapt the nested struct in the WebGPUDevice.test.ts reflection case to a single wrapped value, with Nested holding items: array<vec4f, 2> and Uniforms holding wrapped: Nested. After looking up wrapped, set('wrapped', 'vec4', [1, 0, 0, 1, 0, 1, 0, 1]) should write both colors through the documented flat single-member wrapper. Reflection unwraps the wrapper to get vec4 but tests whether the outer struct itself is an array. The shared check receives array: false and throws before the existing writer can reach the two array elements.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgslUniforms.ts
- size: function
- cause: type reflection unwraps the member while array detection stops at the wrapper
- confidence: sure

## Files read

packages/renderer/src/gpu/blend.ts
packages/renderer/src/gpu/bufferWrite.ts
packages/renderer/src/gpu/resolveTarget.ts
packages/renderer/src/gpu/samplerIndex.ts
packages/renderer/src/gpu/samplingMerge.ts
packages/renderer/src/gpu/scissor.ts
packages/renderer/src/gpu/textureSize.ts
packages/renderer/src/gpu/textureWrite.ts
packages/renderer/src/gpu/types.ts
packages/renderer/src/gpu/uniformTypes.ts
packages/renderer/src/gpu/vertexLayout.ts
packages/renderer/src/gpu/viewport.ts

<!-- done: 5 findings, files read: 12 -->
