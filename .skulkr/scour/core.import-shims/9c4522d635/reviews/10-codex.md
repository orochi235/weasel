## Engine-only imports make boolean groups lose ordinary shape operands
- where: packages/core/src/import-shims/engine.ts:70 (booleanOfChildren)
- scenario: A headless consumer loads a saved scene containing a boolean union of two overlapping rectangle nodes and reads the group's path with `derivedDepOf(scene, groupId)?.path`. With only `@weasel-js/core/engine` imported, both rectangles have a null derived path, so the union returns null. With the main entry's painters loaded, the same group resolves to the union of their silhouettes. Nested clipped groups also lose their clipping in the engine-only path.
- evidence: read
- severity: medium
- fix: scripts/gen-engine-entry.mjs, packages/core/src/core/scene/booleanOfChildren.ts, packages/core/src/canvas/NodeShape.ts, packages/core/src/canvas/ownClip.ts
- size: design
- cause: scene derivation depends on outline and clip readers installed by canvas imports
- confidence: sure

## Files read

packages/core/src/import-shims/engine.ts
packages/core/src/import-shims/groups.ts
packages/core/src/import-shims/icons.ts
packages/core/src/import-shims/json.ts
packages/core/src/import-shims/math.ts
packages/core/src/import-shims/mesh.ts
packages/core/src/import-shims/ops.ts
packages/core/src/import-shims/patterns-builtin.ts
packages/core/src/import-shims/presets.ts
packages/core/src/import-shims/render-worker.ts
packages/core/src/import-shims/renderer.ts
packages/core/src/import-shims/routing.ts
packages/core/src/import-shims/test-seams.ts

<!-- done: 1 findings, files read: 13 -->
