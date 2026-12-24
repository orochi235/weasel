## Canvas readback can read an external WebGL framebuffer
- where: packages/renderer/src/WeaselRenderer.ts:285 (readPixels and readPixelsSync)
- scenario: A caller supplies a stencil-backed WebGL2 context, renders a frame, then binds its own framebuffer for a separate offscreen pass before asking the renderer for a canvas pixel. The renderer's cache still records the default framebuffer, so WebGLDevice.readCanvasSync skips binding it and reads the external framebuffer's color (or gets a GL error if its read attachment is unavailable). Both public read methods should read the canvas regardless of the caller's current framebuffer.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/WebGLDevice.ts, packages/renderer/src/gpu/webgl/glCache.ts
- size: function
- cause: canvas readback trusts a cached framebuffer binding across caller GL work
- confidence: sure

## The pickId contract promises coverage for whole WGSL shaders that write only color
- where: packages/renderer/src/DrawCommand.ts:146 (GroupDrawCommand.pickId)
- scenario: Put an opaque shader using the documented whole-WGSL-module form in a group with pickId 7, then ask renderIdsAsync for a pixel inside it. wgslModuleOf passes the module through, and idDrawn skips programs without the kit id uniform. The pixel keeps the underlying id or 0 despite the command contract saying that custom shaders claim what they paint. The API needs to describe which shader forms can write ids.
- evidence: read
- severity: low
- size: line
- cause: pickId documentation omits the shader output requirement
- confidence: sure

## Files read

packages/renderer/src/DrawCommand.ts
packages/renderer/src/WeaselRenderer.ts
packages/renderer/src/batchBuffers.ts

<!-- done: 2 findings, files read: 3 -->
