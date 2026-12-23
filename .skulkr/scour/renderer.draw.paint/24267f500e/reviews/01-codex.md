# renderer.draw_3 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. The static pass covered image and pattern draw paths, mesh preparation, path paint binding, scratch passes, retained drawing, and stencil state.

## Findings

- **Renderer disposal leaves cached quad geometry allocated** (low, existing D1, still present). `packages/renderer/src/draw/quad.ts:25` creates and caches geometry for each quad attribute layout. `packages/renderer/src/contextResources.ts:155` deletes the quad's vertex and index buffers during disposal but has no corresponding geometry deletion. Recreating renderers on a shared WebGL context can leave vertex arrays allocated until the context is released.

No new distinct finding confirmed in this pass.
