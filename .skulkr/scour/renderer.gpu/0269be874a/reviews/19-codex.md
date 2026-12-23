## Correctly sized packed texture views pass validation and can still be rejected by WebGL
- where: packages/renderer/src/gpu/textureWrite.ts:8 (checkTextureWrite)
- scenario: Pass a one-pixel RGBA patch backed by a Uint32Array or DataView over four prepacked channel bytes. The byte-length check accepts it and WebGPU reinterprets it as bytes, but WebGL passes the original view to texSubImage2D with UNSIGNED_BYTE, which rejects the view type and leaves the old pixel. The whole-image API promises packed bytes too and has the same mismatch.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/glResources.ts
- size: function
- cause: byte-count validation without byte-view normalization
- confidence: sure

## The texture contract accepts decoded image uploads to a WebGPU format that forbids them
- where: packages/renderer/src/gpu/types.ts:301 (GpuDevice.createTexture)
- scenario: Create an r8 mask texture from an ImageBitmap, expecting its red channel to supply the mask as with a packed r8 texture. WebGPU always uses copyExternalImageToTexture for the decoded variant, whose destination formats exclude r8unorm. The returned texture does not contain the requested mask. Replacing an existing r8 texture with the same source form has the same issue.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuResources.ts
- size: design
- cause: decoded uploads are declared independent of destination format
- confidence: sure

## Target sample requests are documented as actual sample counts
- where: packages/renderer/src/gpu/types.ts:89 (GpuTargetDesc.samples)
- scenario: Request a 2× offscreen target to cap MSAA attachment memory. WebGPU maps every request above one to 4×, so the target uses twice the requested per-pixel multisample memory. The descriptor only documents the single-sample aliases and does not state that the backend can choose a different count.
- evidence: read
- severity: low
- size: line
- cause: missing sample-count negotiation contract
- confidence: sure

## Early settle can return successfully for a WGSL shader that fails compilation
- where: packages/renderer/src/gpu/types.ts:205 (GpuProgram.settle)
- scenario: Call createProgram with WGSL containing a shader compilation error and immediately call settle, as the interface's wait contract allows. WebGPU records the failure asynchronously and settle only checks the current failure field, so it returns successfully while ready is still false. A caller relying on settle before installing a replacement can accept a failed program.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: design
- cause: synchronous completion contract over asynchronous diagnostics
- confidence: sure

## A GLSL program supplying its own ID output reports that it cannot write IDs
- where: packages/renderer/src/gpu/types.ts:219 (GpuProgramOptions.ids)
- scenario: Create a GLSL program with a hand-written fragment output at location 1 and pass ids: false, the documented setting for that shader. GlProgram sets writesIds from whether it injected an output, so the program reports false even though it writes IDs. A caller using the reported capability to set GpuDrawState.ids leaves those IDs out of the target.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/GlProgram.ts
- size: design
- cause: output capability conflated with automatic shader rewriting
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

<!-- done: 5 findings, files read: 10 -->
