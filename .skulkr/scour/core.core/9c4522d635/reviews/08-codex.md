# core.core review

- Main revision: `effc2d7db0de8bd74b3e54c13aa3274d998afb6f`
- Passes: 1
- Verification: source inspection
- Scope: core adapters, device and stylus input, persistence, selection, and scene streaming.

## Findings

1. **Reordering streamed siblings does not keep them in the scene.** Scene streaming promises to retain a node touched by a recorded edit, but its edit pass adopts only nodes reported as posed, data-changed, reparented, or removed (`packages/core/src/core/stream/streamScene.ts:25`, `:87`). The scene edit summary explicitly excludes sibling reorders from reparenting (`packages/core/src/core/scene/editPass.ts:15`). A sibling reorder on otherwise untouched streamed nodes can therefore be lost when the cell is unloaded and reloaded.
