## A second resolve can lose the multisampled source on WebGL
- where: packages/renderer/src/gpu/types.ts:336 (GpuDevice.resolve)
- scenario: Clear and draw into a multisampled target, end the pass, and resolve its color into two distinct single-sampled targets in succession. The first WebGL resolve invalidates the source color, so the second can copy undefined pixels. WebGPU preserves the source with storeOp 'store'. The interface promises a copy and allows both calls after the source has been cleared.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/glTargets.ts
- size: design
- cause: WebGL discards source color after a copy
- confidence: sure

## Checking for a sampler element can skip a supported texture write on WebGL
- where: packages/renderer/src/gpu/types.ts:189 (GpuProgram.has)
- scenario: Look up the base name u_layers of a two-element sampler with both elements active and reflection disabled. A caller checks has('u_layers[1]') before setting that element. WebGPU answers true for the element under the looked-up root. WebGL answers false because its has checks exact map keys, although its setTexture accepts the bracketed name under the same base lookup and would bind slot 1. The guard silently leaves that layer unset on WebGL.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/GlProgram.ts
- size: function
- cause: sampler setters and presence checks use different name resolution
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

<!-- done: 2 findings, files read: 11 -->
