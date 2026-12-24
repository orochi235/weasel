## A second resolve can lose a multisampled target's color on WebGL
- where: packages/renderer/src/gpu/types.ts:327 (GpuDevice.resolve)
- scenario: Draw into a cleared multisampled scratch target, end the pass, then copy its color into two distinct single-sampled targets. The contract permits both copies after that clear. WebGL's resolve invalidates the source color after the first copy, so the second copy reads undefined contents. WebGPU resolves with storeOp 'store' and preserves the source for the second copy.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/glTargets.ts, packages/renderer/src/gpu/webgpu/wgpuTargets.ts
- size: design
- cause: resolve has incompatible source lifetime semantics
- confidence: sure

## The documented lookup requirement disagrees with reflected WebGL setters
- where: packages/renderer/src/gpu/types.ts:182 (GpuProgram.lookupUniforms)
- scenario: Create a reflected WebGL program with an active float uniform, look up only a different uniform, and call set1f on the omitted uniform. The contract says every setter ignores names left out, but GlProgram.readLinkedUniforms registers the omitted name and GlProgram.at accepts it. The custom program path in CustomPrograms.ts relies on reflection to expose uniforms without manually listing them.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the lookup contract omits automatic registration by reflection
- confidence: sure

## An ignored uniform can still throw during a generic write
- where: packages/renderer/src/gpu/types.ts:199 (GpuProgram.set)
- scenario: A shared updater writes a two-element float payload for a vec4 uniform present in one shader variant and absent in another. Even on the variant without that uniform, both generic setters validate the length before looking up the name and throw RangeError, despite the program contract that undeclared names are ignored.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/GlProgram.ts, packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: function
- cause: payload validation precedes uniform lookup
- confidence: sure

## WebGL target sample reports and memory estimates can use the requested count
- where: packages/renderer/src/gpu/types.ts:89 (GpuTargetDesc.samples)
- scenario: Request two samples for an RGBA8 offscreen target on a WebGL2 device whose only multisampled RGBA8 allocation is four samples. The renderbuffer allocation rounds up, but glTargets.createTarget returns the requested two and uses two in its bytes getter. Callers relying on the documented actual count or using bytes for a target budget get an underestimate.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/glTargets.ts
- size: function
- cause: allocation count is inferred from the request
- confidence: sure

## Sampling accepts a nearest min filter that mipmapping silently overrides
- where: packages/renderer/src/gpu/types.ts:26 (GpuSampling.min)
- scenario: Generate levels for a pixel-art texture and set sampling to min 'nearest' with mipmap true to retain sharp texels within each level while filtering between levels. WebGL selects LINEAR_MIPMAP_LINEAR and WebGPU hardcodes linear minification. Both blend adjacent texels even though the type accepts nearest. If trilinear filtering is the intended only mipmapped mode, the descriptor should reject the combination, including when setSampling changes one setting.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/glResources.ts, packages/renderer/src/gpu/webgpu/wgpuResources.ts
- size: design
- cause: independent descriptor fields encode a setting both backends ignore
- confidence: sure

## Manually supplied GLSL id outputs are reported as absent
- where: packages/renderer/src/gpu/types.ts:180 (GpuProgram.writesIds)
- scenario: Follow GpuProgramOptions.ids and pass ids false for a GLSL program that supplies its own location-1 output, as the id composite does. GlProgram assigns writesIds from whether it rewrote the shader, so callers see false even though the shader has the output the property describes.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/GlProgram.ts
- size: design
- cause: id-output capability is conflated with shader injection
- confidence: sure

## Files read

packages/renderer/src/gpu/blend.ts
packages/renderer/src/gpu/bufferWrite.ts
packages/renderer/src/gpu/resolveTarget.ts
packages/renderer/src/gpu/samplerIndex.ts
packages/renderer/src/gpu/samplingMerge.ts
packages/renderer/src/gpu/textureSize.ts
packages/renderer/src/gpu/textureWrite.ts
packages/renderer/src/gpu/types.ts
packages/renderer/src/gpu/uniformTypes.ts
packages/renderer/src/gpu/vertexLayout.ts

<!-- done: 6 findings, files read: 10 -->
