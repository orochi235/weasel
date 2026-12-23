# renderer.draw_1 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked batching and matrices, stencil and hull clipping, clipped strokes, aligned ribbons, corner metadata, and color glyph rendering.

## Findings

- **Leaving a curved clip can leave stray stencil coverage** (medium, existing ledger finding, still present). `packages/renderer/src/draw/clip.ts:231` obtains the stencil mesh using the current draw state's flattening tolerance, even when drawing through a saved clip transform. If the tolerance differs between push and pop, the two approximations can cover different pixels and stencil coverage can remain after the clip is removed. Later clipped artwork can render incorrectly along that edge.

No new distinct finding confirmed in this pass.
