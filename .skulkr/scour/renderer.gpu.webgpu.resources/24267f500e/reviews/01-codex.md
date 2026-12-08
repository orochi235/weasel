# renderer.gpu.webgpu_2 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. The static pass focused on texture writes and mipmaps, target resolve and readback, and utility and shared shader paths.

## Findings

- **WebGPU mipmaps can lose thin features on odd-sized textures** (medium). `packages/renderer/src/gpu/webgpu/wgpuUtility.ts:29` uses one bilinear lookup per output texel for the documented box filter. When a dimension contracts from three texels to one, the lookup is centered exactly on the middle source texel. The outer two texels contribute no color or alpha on that axis. Thin borders and other features can disappear when an image is minified, and the coarsest levels can have a biased color or opacity.
