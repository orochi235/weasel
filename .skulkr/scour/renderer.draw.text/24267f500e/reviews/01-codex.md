# renderer.draw_4 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. The static pass covered text draws and layer uploads, triangle cutting, uniform caching, and vertex colors.

## Findings

- **ID-only frames retain text layer uploads across requests** (medium, new in this pass). `packages/renderer/src/draw/textLayer.ts:85` stores uploaded layers by command-array identity, with obsolete entries evicted by `endFrame` at line 101. The normal color render calls that hook, while the shared ID frame path in `packages/renderer/src/WeaselRenderer.ts:280` draws through the same text-layer cache without advancing its eviction. A workload that submits ID frames with fresh text arrays and never submits a color frame can accumulate the arrays and their GPU buffers until renderer disposal.
