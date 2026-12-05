# renderer.draw_2 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Static review focused on effects target lifetime, gradient coordinates, and picking readback.

## Findings

- **Rectangular ID readback can miss objects at low pixel ratios** (medium, new in this pass). `packages/renderer/src/draw/idRender.ts:58` rounds the requested CSS rectangle outward to whole device pixels, but line 63 culls against the original CSS rectangle. The culler adds one CSS pixel of slack, while a single readback pixel can span several CSS pixels when the renderer is configured below DPR 1. A small object that covers a returned pixel's center can be culled before it draws, causing a picking or coverage mask query to return a background ID where a full-frame readback returns the object's ID.
- **Short linear gradients change appearance when batching changes** (medium, existing D1, still present). `packages/renderer/src/draw/gradient.ts:93` uses the unfloored gradient length in batched ramp coordinates. The direct shader at `packages/renderer/src/shaders/gradFill.ts:53` floors its divisor at 0.0001, so a shorter nonzero gradient can produce different colors through the two draw paths.
