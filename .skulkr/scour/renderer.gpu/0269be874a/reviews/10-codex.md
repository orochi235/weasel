# renderer.gpu single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. The static pass checked shared upload and sampling helpers, WebGL texture and program lifecycle, and canvas readback against the existing ledger.

## Findings

- **Canvas readback can return a blank image for a supplied WebGL context** (existing ledger finding, still present). `packages/renderer/src/gpu/webgl/WebGLDevice.ts:270` warns when a caller-supplied context lacks `preserveDrawingBuffer` but still reads that framebuffer. After the browser discards its contents, a caller can receive zeroed pixels instead of the visible frame. The renderer-created context explicitly enables preservation.

The earlier whole-texture mipmap and failed shader-allocation findings were rechecked. Current texture writes invalidate old mip levels, and the null shader-allocation branch deletes any stage it obtained before returning or throwing.
