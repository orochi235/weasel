# renderer.gpu.webgpu_3 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. The static pass focused on WGSL entry reflection, uniform layout and upload, and the paint and glyph shader interfaces.

## Findings

- **WGSL vertex attribute aliases can shadow explicit names** (existing ledger finding, still present). `packages/renderer/src/gpu/webgpu/wgslEntries.ts:68` inserts both declared names and synthesized aliases into the same map in declaration order. A shader with `a_position` and `position` at different locations can have the explicit `a_position` entry replaced by the synthesized one. Geometry binding can then move the position stream to a different slot when those declarations are reordered.

No new distinct finding confirmed in this pass.
