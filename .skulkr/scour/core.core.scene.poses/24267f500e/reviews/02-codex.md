# core.core.scene.part2_3 review

- Main revision: `effc2d7db0de8bd74b3e54c13aa3274d998afb6f`
- Passes: 1
- Verification: source inspection
- Scope: pose override stacks, pose recording and writes, spec reconciliation, and render ordering.

## Findings

1. **Clearing a ply from the wrong node can change its precedence on reinstall.** The override stack deletes the entry's saved claim before checking whether the named node actually contains it (`packages/core/src/core/scene/plyStacks.ts:58`). The unsuccessful clear sends no change notification, yet the original node's ply has lost its saved place. If that node is later fully cleared and its writers reinstall, the affected ply receives a new claim and can override a writer that previously sat above it.
