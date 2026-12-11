# dither — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered CPU threshold, ordered and diffusion methods, compositing, protect-mask rounding, GPU grid coordinates, texture upload, and the GLSL and WGSL paths.

## Empty protect masks can allocate large bitmaps

Low severity. Confirmed by source inspection in `packages/dither/src/gpu/createProtectTexture.ts:21`. A mask of width zero and positive height has no dots and passes length validation, but the upload allocates a one-pixel-wide bitmap with the full specified height. The same happens with width and height reversed. Large empty grids can waste memory or fail bitmap creation despite containing no data. A single placeholder texel is sufficient for an empty mask because the shader checks the original dimensions before sampling.
